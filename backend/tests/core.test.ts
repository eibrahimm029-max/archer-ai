import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.ts';
import { can } from '../src/permissions/rbac.ts';

test('auth flow over HTTP', async () => {
  const app = createApp('x'.repeat(32)).listen(0);
  const url = `http://localhost:${(app.address() as { port: number }).port}`;
  const call = async (path: string, body?: object, token?: string) => {
    const r = await fetch(url + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
      headers: token ? { authorization: `Bearer ${token}` } : {} });
    return { status: r.status, data: await r.json() as any };
  };
  try {
    const cred = { email: 'a@example.com', password: 'long-password-1' };
    assert.equal((await call('/health')).status, 200);
    assert.equal((await call('/auth/register', cred)).status, 201);
    assert.equal((await call('/auth/register', cred)).status, 409);
    assert.equal((await call('/me')).status, 401);
    const { data } = await call('/auth/login', cred);
    assert.equal((await call('/me', undefined, data.accessToken)).status, 200);
    assert.equal((await call('/me', undefined, data.accessToken + 'x')).status, 401);
    const next = await call('/auth/refresh', { refreshToken: data.refreshToken });
    assert.equal(next.status, 200);
    assert.equal((await call('/auth/refresh', { refreshToken: data.refreshToken })).status, 401);
    await call('/auth/logout', {}, next.data.accessToken);
    assert.equal((await call('/me', undefined, next.data.accessToken)).status, 401);
    for (let i = 0; i < 5; i++) await call('/auth/login', { ...cred, password: 'wrong-password' });
    assert.equal((await call('/auth/login', cred)).status, 429);
  } finally { app.close(); }
});

test('unauthorized roles are refused', () => {
  const chairman = [{ role: 'CHAIRMAN' as const, scope: 'state:a/district:b/union:c' }];
  assert.ok(can(chairman, 'union.budget.manage', 'state:a/district:b/union:c'));
  assert.ok(!can(chairman, 'union.budget.manage', 'state:a/district:b/union:cc'));
  assert.ok(!can([{ role: 'CHOWKIDAR', scope: 'state:a' }], 'district.budget.manage', 'state:a/district:b'));
});
