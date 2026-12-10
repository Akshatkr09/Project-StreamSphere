import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'streamsphere-automated-test-secret-at-least-32-characters';
process.env.DEMO_USER_EMAIL = 'demo@streamsphere.app';
process.env.DEMO_USER_PASSWORD = 'StreamSphereDemo2026!';
delete process.env.DATABASE_URL;

const { app, initDb } = await import('../server.js');
let server;
let baseUrl;
let demoToken;
let demoUser;

before(async () => {
  await initDb();
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function request(path, options = {}) {
  const response = await fetch(baseUrl + path, options);
  const body = await response.json();
  return { response, body };
}

test('health endpoint reports demo mode', async () => {
  const { response, body } = await request('/health');
  assert.equal(response.status, 200);
  assert.equal(body.status, 'ok');
  assert.equal(body.database, 'demo-memory');
});

test('catalogue contains four credited open films', async () => {
  const { response, body } = await request('/api/v1/catalog');
  assert.equal(response.status, 200);
  assert.equal(body.total, 4);
  assert.deepEqual(body.items.map((film) => film.slug).sort(), [
    'big-buck-bunny', 'elephants-dream', 'sintel', 'tears-of-steel',
  ]);
  assert.ok(body.items.every((film) => film.attribution && film.license_url));
});

test('catalogue search and genre filtering work', async () => {
  const { body } = await request('/api/v1/catalog?genre=Sci-Fi');
  assert.equal(body.total, 2);
  const search = await request('/api/v1/catalog?search=dragon');
  assert.equal(search.body.total, 1);
  assert.equal(search.body.items[0].slug, 'sintel');
});

test('demo account can sign in and receive a token', async () => {
  const { response, body } = await request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'DEMO@STREAMSPHERE.APP', password: 'StreamSphereDemo2026!' }),
  });
  assert.equal(response.status, 200);
  assert.ok(body.token);
  assert.equal(body.user.email, 'demo@streamsphere.app');
  demoToken = body.token;
  demoUser = body.user;
});

test('registration validates input and rejects duplicate emails', async () => {
  const invalid = await request('/api/v1/auth/register', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test User', email: 'test@example.com', password: 'short' }),
  });
  assert.equal(invalid.response.status, 400);

  const created = await request('/api/v1/auth/register', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test User', email: 'test@example.com', password: 'StrongPass123!' }),
  });
  assert.equal(created.response.status, 201);
  assert.ok(created.body.token);

  const duplicate = await request('/api/v1/auth/register', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test User', email: 'TEST@example.com', password: 'StrongPass123!' }),
  });
  assert.equal(duplicate.response.status, 409);
});

test('authenticated profile and playback progress can be saved and resumed', async () => {
  const headers = { authorization: `Bearer ${demoToken}`, 'content-type': 'application/json' };
  const profile = await request('/api/v1/me', { headers });
  assert.equal(profile.response.status, 200);
  assert.equal(profile.body.id, demoUser.id);

  const catalogue = await request('/api/v1/catalog');
  const film = catalogue.body.items[0];
  const started = await request('/api/v1/playback/sessions', {
    method: 'POST', headers,
    body: JSON.stringify({ mediaId: film.id, progressSeconds: 75 }),
  });
  assert.equal(started.response.status, 201);
  assert.equal(started.body.progressSeconds, 75);

  const updated = await request(`/api/v1/playback/sessions/${started.body.sessionId}`, {
    method: 'PATCH', headers, body: JSON.stringify({ progressSeconds: 120 }),
  });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.body.progress_seconds, 120);

  const history = await request('/api/v1/me/continue-watching', { headers });
  assert.equal(history.response.status, 200);
  assert.equal(history.body.items[0].progress_seconds, 120);
  assert.equal(history.body.items[0].slug, film.slug);
});

test('playback routes reject unauthenticated requests', async () => {
  const { response } = await request('/api/v1/playback/sessions', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ mediaId: 'not-authorized' }),
  });
  assert.equal(response.status, 401);
});

test('CORS allows the deployed web app and blocks unknown origins', async () => {
  const allowed = await fetch(baseUrl + '/health', { headers: { origin: 'https://streamsphere-web.vercel.app' } });
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://streamsphere-web.vercel.app');

  const blocked = await fetch(baseUrl + '/health', { headers: { origin: 'https://untrusted.example' } });
  assert.equal(blocked.headers.get('access-control-allow-origin'), null);
});

test('diagnose candidate official film media mirrors', async () => {
  const candidates = [
    ['Big Buck Bunny', 'https://archive.org/download/BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4'],
    ['Elephants Dream', 'https://download.blender.org/ED/elephantsdream-720-h264-st-aac.mov'],
    ['Sintel', 'https://peach.themazzone.com/durian/movies/sintel-1024-surround.mp4'],
    ['Tears of Steel', 'https://download.blender.org/demo/movies/ToS/tears_of_steel_720p.mov'],
  ];
  for (const [title, url] of candidates) {
    try {
      const response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(15000) });
      console.log(`Candidate source: ${title} -> HTTP ${response.status}, ${response.headers.get('content-type')}`);
    } catch (error) {
      console.log(`Candidate source: ${title} -> ${error instanceof Error ? error.message : 'request failed'}`);
    }
  }
});
