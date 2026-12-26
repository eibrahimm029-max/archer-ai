import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { firebaseVerifier } from '../src/auth/firebase.ts';

test('accepts only a correctly signed token for this project', async () => {
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pem = keys.publicKey.export({ type: 'spki', format: 'pem' }) as string;
  const now = Math.floor(Date.now() / 1000);
  const make = (extra = {}) => {
    const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const body = `${enc({ alg: 'RS256', kid: 'k' })}.${enc({ aud: 'p', iss: 'https://securetoken.google.com/p',
      sub: 'u1', iat: now, auth_time: now, exp: now + 600, ...extra })}`;
    return `${body}.${sign('RSA-SHA256', Buffer.from(body), keys.privateKey).toString('base64url')}`;
  };
  const check = firebaseVerifier('p', async () => ({ k: pem }));
  assert.equal(await check(make()), 'u1');
  for (const bad of [make({ aud: 'x' }), make({ exp: now - 1 }), make({ suspended: true }), make() + 'AAAA', 'junk'])
    await assert.rejects(check(bad), /unauthorized/);
  await assert.rejects(firebaseVerifier(undefined)('t'), /NOT CONFIGURED/);
});
