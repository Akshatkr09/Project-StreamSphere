import { Router } from 'express';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { prisma } from '../lib/prisma';
import { asyncHandler, AppError } from '../lib/errors';
import { authenticate } from '../middleware/auth';
import { createPlaybackToken } from '../lib/tokens';
import { env } from '../lib/config';
import { assertPlaybackEntitlement } from './playback-policy';

export const playbackRouter = Router();
playbackRouter.use(authenticate);
const startSchema = z.object({ contentId: z.string().min(1), deviceKey: z.string().trim().min(3).max(120).regex(/^[\w .:-]+$/), deviceName: z.string().trim().min(2).max(80).default('My device') });

async function assertEntitled(userId: string, contentId: string) {
  const [user, content, subscription] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { status: true } }),
    prisma.content.findUnique({ where: { id: contentId } }),
    prisma.subscription.findFirst({ where: { userId, status: 'ACTIVE', startsAt: { lte: new Date() }, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }, orderBy: { createdAt: 'desc' } })
  ]);
  if (!user) throw new AppError(403, 'Your account is not active.', 'ACCOUNT_INACTIVE');
  if (!content) throw new AppError(404, 'This title is not available.', 'CONTENT_NOT_FOUND');
  const entitlement = assertPlaybackEntitlement({ userStatus: user.status, contentStatus: content.status, requiredPlan: content.planRequired, rating: content.rating, subscriptionPlan: subscription?.plan, subscriptionStatus: subscription?.status, subscriptionStartsAt: subscription?.startsAt, subscriptionExpiresAt: subscription?.expiresAt });
  return { content, currentPlan: entitlement.plan };
}

playbackRouter.post('/sessions', asyncHandler(async (req, res) => {
  const input = startSchema.parse(req.body);
  const { content } = await assertEntitled(req.user!.id, input.contentId);
  const readyAsset = await prisma.mediaAsset.findFirst({ where: { contentId: content.id, status: 'READY' }, include: { renditions: true } });
  if (!readyAsset) throw new AppError(503, 'This title is still being prepared. Please try again soon.', 'MEDIA_NOT_READY');
  const now = new Date();
  const session = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${req.user!.id}))`;
    await tx.playbackSession.updateMany({ where: { userId: req.user!.id, status: 'ACTIVE', expiresAt: { lte: now } }, data: { status: 'EXPIRED' } });
    const userSessions = await tx.playbackSession.findMany({ where: { userId: req.user!.id, status: 'ACTIVE', expiresAt: { gt: now } }, select: { deviceId: true } });
    const activeIds = new Set(userSessions.map(s => s.deviceId));
    const knownDevice = await tx.device.findUnique({ where: { userId_deviceKey: { userId: req.user!.id, deviceKey: input.deviceKey } } });
    const isAlreadyActive = knownDevice && activeIds.has(knownDevice.id);
    if (!isAlreadyActive && activeIds.size >= 2) throw new AppError(409, 'You have reached the 2-device playback limit. Stop another session first.', 'DEVICE_LIMIT_REACHED');
    const device = knownDevice ? await tx.device.update({ where: { id: knownDevice.id }, data: { name: input.deviceName, lastSeenAt: now } }) : await tx.device.create({ data: { userId: req.user!.id, deviceKey: input.deviceKey, name: input.deviceName } });
    const jti = crypto.randomUUID();
    return tx.playbackSession.create({ data: { userId: req.user!.id, contentId: content.id, deviceId: device.id, tokenJti: jti, expiresAt: new Date(now.getTime() + 60 * 60 * 1000) } });
  });
  const token = createPlaybackToken({ sessionId: session.id, userId: req.user!.id, contentId: content.id, jti: session.tokenJti });
  res.status(201).json({ data: { sessionId: session.id, playbackToken: token, tokenExpiresInSeconds: 300, sessionExpiresAt: session.expiresAt, stream: { type: 'PROGRESSIVE', url: `/api/v1/playback/sessions/${session.id}/manifest`, mimeType: readyAsset.mimeType }, availableRenditions: readyAsset.renditions.map(r => ({ label: r.label, width: r.width, height: r.height })) } });
}));

playbackRouter.get('/sessions/:sessionId/manifest', asyncHandler(async (req, res) => {
  const sessionId = z.string().min(1).parse(req.params.sessionId);
  const token = z.string().min(20).parse(req.header('x-playback-token'));
  let claims: jwt.JwtPayload;
  try { claims = jwt.verify(token, env.PLAYBACK_SIGNING_SECRET, { audience: 'streamsphere-playback' }) as jwt.JwtPayload; }
  catch { throw new AppError(401, 'Playback authorization has expired. Start playback again.', 'PLAYBACK_TOKEN_INVALID'); }
  if (claims.sub !== req.user!.id || typeof claims.jti !== 'string' || typeof claims.contentId !== 'string') throw new AppError(401, 'Playback token does not match this account.', 'PLAYBACK_TOKEN_INVALID');
  const session = await prisma.playbackSession.findFirst({ where: { id: sessionId, userId: req.user!.id, tokenJti: claims.jti, contentId: claims.contentId, status: 'ACTIVE', expiresAt: { gt: new Date() } }, include: { content: { include: { assets: { where: { status: 'READY' }, take: 1 } } } } });
  if (!session) throw new AppError(403, 'Playback session is no longer authorized.', 'PLAYBACK_SESSION_REVOKED');
  await assertEntitled(req.user!.id, session.contentId);
  const asset = session.content.assets[0];
  if (!asset) throw new AppError(503, 'Media asset is unavailable.', 'MEDIA_UNAVAILABLE');
  res.json({ data: { contentId: session.contentId, title: session.content.title, mediaUrl: asset.storageKey.startsWith('http') ? asset.storageKey : `/media/${encodeURIComponent(asset.storageKey)}`, mimeType: asset.mimeType, expiresAt: new Date(Math.min(Date.now() + 60_000, session.expiresAt.getTime())) } });
}));

playbackRouter.post('/sessions/:sessionId/token', asyncHandler(async (req, res) => {
  const sessionId = z.string().min(1).parse(req.params.sessionId);
  const session = await prisma.playbackSession.findFirst({ where: { id: sessionId, userId: req.user!.id, status: 'ACTIVE', expiresAt: { gt: new Date() } } });
  if (!session) throw new AppError(403, 'Playback session is no longer active.', 'PLAYBACK_SESSION_REVOKED');
  await assertEntitled(req.user!.id, session.contentId);
  const token = createPlaybackToken({ sessionId, userId: session.userId, contentId: session.contentId, jti: session.tokenJti });
  res.json({ data: { playbackToken: token, tokenExpiresInSeconds: 300 } });
}));

playbackRouter.delete('/sessions/:sessionId', asyncHandler(async (req, res) => {
  const sessionId = z.string().min(1).parse(req.params.sessionId);
  const updated = await prisma.playbackSession.updateMany({ where: { id: sessionId, userId: req.user!.id, status: 'ACTIVE' }, data: { status: 'REVOKED', revokedAt: new Date() } });
  if (!updated.count) throw new AppError(404, 'Playback session not found.', 'SESSION_NOT_FOUND');
  res.status(204).send();
}));

playbackRouter.get('/sessions', asyncHandler(async (req, res) => {
  const sessions = await prisma.playbackSession.findMany({ where: { userId: req.user!.id, status: 'ACTIVE', expiresAt: { gt: new Date() } }, include: { content: { select: { title: true, posterUrl: true } }, device: { select: { name: true, lastSeenAt: true } } }, orderBy: { createdAt: 'desc' } });
  res.json({ data: sessions });
}));
