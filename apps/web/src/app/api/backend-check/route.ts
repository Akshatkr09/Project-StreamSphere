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
    const items = Array.isArray(catalog?.items) ? catalog.items : [];
    const ok = healthResponse.ok && catalogResponse.ok;
    return Response.json({
      status: ok ? 'ok' : 'degraded',
      api: { status: healthResponse.status, health },
      catalog: {
        status: catalogResponse.status,
        total: items.length,
        creditedTitles: items.filter((item) => Boolean(item.attribution && item.license_url)).length,
        titles: items.map((item) => item.title),
      },
      checkedAt: new Date().toISOString(),
    }, { status: ok ? 200 : 503 });
  } catch {
    return Response.json({ status: 'error', message: 'Could not reach the StreamSphere API' }, { status: 502 });
  }
}
