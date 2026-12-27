const test = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process');
const WebSocket = require('ws');
const url = 'http://localhost:3999', m = url + '/api/matches/demo';
const call = async (u, body, t) => {
  const r = await fetch(u, body && { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t }, body: JSON.stringify(body) });
  return [r.status, await r.json()];
};
test('API and WebSocket contract', async t => {
  const srv = spawn('node', ['server.js'], { cwd: __dirname + '/..', env: { ...process.env, PORT: '3999', DB_FILE: ':memory:', LLM_API_KEY: '', ADMIN_EMAIL: 'a@x.com', ADMIN_PASSWORD: 'secret123' } });
  t.after(() => srv.kill());
  await new Promise(r => srv.stdout.once('data', r));
  assert.equal((await call(url + '/api/health'))[1].status, 'ok');
  const [, fan] = await call(url + '/api/auth/signup', { email: 'f@x.com', password: 'secret123', name: 'Fan' });
  const [, admin] = await call(url + '/api/auth/login', { email: 'a@x.com', password: 'secret123' });
  assert.equal((await call(m + '/simulate', {}, fan.token))[0], 403);
  const pick = { innings: 1, over: 5, bucket: '6-10' };
  assert.equal((await call(m + '/predictions', pick, fan.token))[0], 201);
  assert.equal((await call(m + '/predictions', pick, fan.token))[0], 409);
  assert.equal((await call(m + '/simulate', { balls: 40 }, admin.token))[0], 200);
  assert.equal((await call(m + '/predictions', { ...pick, over: 1 }, fan.token))[0], 409);
  const { balls } = (await call(m + '/balls?since=10'))[1];
  assert.ok(balls.length >= 30 && balls.every((b, i) => b.seq === 11 + i));
  const seqs = await new Promise(res => {
    const got = [], ws = new WebSocket('ws://localhost:3999/ws?matchId=demo&since=5');
    ws.on('message', d => { const x = JSON.parse(d); if (x.type === 'ball') got.push(x.seq); if (got.length === 36) { ws.close(); res(got); } });
  });
  assert.ok(seqs.every((s, i) => s === 6 + i));
  assert.equal((await call(m + '/chat', { text: 'you idiot' }, fan.token))[0], 422);
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await call(m + '/chat', { text: 'go team' }, fan.token))[0]);
  assert.equal(codes.at(-1), 429);
  assert.match((await call(m + '/ask', { question: 'who will win?' }, fan.token))[1].answer, /can't answer/);
});
