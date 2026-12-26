import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.ts';
import { totp } from '../src/admin/admin.ts';
import { hash } from '../src/auth/auth.ts';

test('owner auth, role assignment and protected route', async () => {
  const totpHex = '11'.repeat(20);
  const app = createApp('u'.repeat(32), { email: 'o@example.com', passwordHash: hash('owner-password-123'),
    totpHex, secret: 'a'.repeat(32) }).listen(0);
  const url = `http://localhost:${(app.address() as { port: number }).port}`;
  const call = async (method: string, path: string, body?: object, t?: string) => {
    const r = await fetch(url + path, { method, body: body && JSON.stringify(body),
      headers: t ? { authorization: `Bearer ${t}` } : {} });
    return { status: r.status, data: await r.json() as any };
  };
  try {
    const cred = { email: 'c@example.com', password: 'long-password-1' };
    await call('POST', '/auth/register', cred);
    const user = (await call('POST', '/auth/login', cred)).data.accessToken;
    const budget = { scope: 'state:surjo/district:d/union:u', amount: 5 };
    assert.equal((await call('PUT', '/government/union-budget', budget, user)).status, 403);
    assert.equal((await call('GET', '/admin/audit', undefined, user)).status, 401);
    const login = { email: 'o@example.com', password: 'owner-password-123', code: totp(totpHex, Math.floor(Date.now() / 30000)) };
    const owner = (await call('POST', '/admin/login', login)).data.adminToken;
    assert.equal((await call('POST', '/admin/login', login)).status, 401); // code replay
    assert.equal((await call('PUT', '/admin/assignments', { email: cred.email, role: 'CHAIRMAN', scope: budget.scope }, owner)).status, 200);
    assert.equal((await call('PUT', '/government/union-budget', budget, user)).status, 200);
    await call('PUT', '/admin/roles', { role: 'CHAIRMAN', actions: [] }, owner);
    assert.equal((await call('PUT', '/government/union-budget', budget, user)).status, 403);
    assert.equal((await call('POST', '/me/state', { stateId: 'surjo' }, user)).status, 200);
    assert.equal((await call('POST', '/me/state', { stateId: 'nodi' }, user)).status, 409);
  } finally { app.close(); }
});
