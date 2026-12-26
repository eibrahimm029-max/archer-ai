import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createApp } from '../src/app.ts';
import { totp } from '../src/admin/admin.ts';
import { hash } from '../src/auth/auth.ts';
import { loadConfig } from '../src/config/config.ts';
import { filePersistence } from '../src/persistence/persistence.ts';
import { NATIONS } from '../src/world/nations.ts';

test('license, suspension, origin and restart persistence', async () => {
  const persistence = filePersistence(mkdtempSync(tmpdir() + '/sc-') + '/data.json');
  const totpHex = '22'.repeat(20);
  const owner = { email: 'o@example.com', passwordHash: hash('owner-password-123'), totpHex, secret: 'a'.repeat(32) };
  const start = () => createApp('u'.repeat(32), owner, { persistence }).listen(0);
  let app = start();
  const call = async (method: string, path: string, body?: object, t?: string, extra = {}) => {
    const port = (app.address() as { port: number }).port;
    const r = await fetch(`http://localhost:${port}${path}`, { method, body: body && JSON.stringify(body),
      headers: { ...(t && { authorization: `Bearer ${t}` }), ...extra } });
    return { status: r.status, data: await r.json() as any };
  };
  try {
    const cred = { email: 't@example.com', password: 'long-password-1' };
    await call('POST', '/auth/register', cred);
    const s = (await call('POST', '/auth/login', cred)).data;
    await call('POST', '/me/state', { stateId: 'surjo' }, s.accessToken);
    const trade = { licenseId: 'lic-1', note: 'sold rice' };
    assert.equal((await call('POST', '/trade/record', trade, s.accessToken)).status, 403);
    const admin = (await call('POST', '/admin/login', { email: owner.email, password: 'owner-password-123',
      code: totp(totpHex, Math.floor(Date.now() / 30000)) })).data.adminToken;
    await call('PUT', '/admin/licenses', { email: cred.email, licenseId: 'lic-1' }, admin);
    assert.equal((await call('POST', '/trade/record', trade, s.accessToken)).status, 200);
    assert.equal((await call('GET', '/admin/learning', undefined, admin)).data['POST /trade/record'].denied, 1);
    assert.equal((await call('GET', '/health', undefined, undefined, { origin: 'https://evil.example' })).status, 403);
    app.close(); app = start();
    assert.equal((await call('GET', '/me/memory', undefined, s.accessToken)).data[0].note, 'sold rice');
    const admin2 = await call('GET', '/admin/audit', undefined, admin);
    assert.equal(admin2.status, 401); // admin sessions do not survive restart
    app.close();
    const data = persistence.load();
    data.users[0][1].suspended = true;
    persistence.save(data);
    app = start();
    assert.equal((await call('POST', '/auth/refresh', { refreshToken: s.refreshToken })).status, 401);
    data.audit[0].ok = !data.audit[0].ok;
    persistence.save(data);
    assert.throws(() => createApp('u'.repeat(32), owner, { persistence }), /integrity/);
  } finally { app.close(); }
});

test('nations and config fail closed', () => {
  assert.equal(new Set(NATIONS.map(([id]) => id)).size, 50);
  assert.equal(NATIONS.at(-1)![1].tier, 5);
  assert.throws(() => loadConfig({ ALLOWED_ORIGINS: '*' }));
  assert.throws(() => loadConfig({ OWNER_EMAIL: 'o@example.com' }));
});
