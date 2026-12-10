export const dynamic = 'force-dynamic';

export async function GET() {
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!apiBase) {
    return Response.json({ status: 'error', message: 'NEXT_PUBLIC_API_URL is not configured' }, { status: 500 });
  }

  const healthUrl = apiBase.replace(/\/api\/v1$/, '') + '/health';
  try {
    const [healthResponse, catalogResponse] = await Promise.all([
      fetch(healthUrl, { cache: 'no-store' }),
      fetch(apiBase + '/catalog', { cache: 'no-store' }),
    ]);
    const health = await healthResponse.json().catch(() => null);
    const catalog = await catalogResponse.json().catch(() => null);

    return Response.json({
      status: healthResponse.ok && catalogResponse.ok ? 'ok' : 'degraded',
      api: { status: healthResponse.status, health },
      catalog: {
        status: catalogResponse.status,
        total: Array.isArray(catalog?.items) ? catalog.items.length : null,
      },
      checkedAt: new Date().toISOString(),
    }, { status: healthResponse.ok && catalogResponse.ok ? 200 : 503 });
  } catch {
    return Response.json({ status: 'error', message: 'Could not reach the StreamSphere API' }, { status: 502 });
  }
}
