import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { createEconomy, type Economy } from '../src/economy/economy.ts';
import { firestoreWriter } from '../src/sync/firestore.ts';
import { loadConfig } from '../src/config/config.ts';

test('job pays once, only from a licensed employer with funds', () => {
  const db: Economy = { shops: [], jobs: [], ledger: [] };
  const e = createEconomy(db, () => {}, (s) => s === 'surjo');
  e.putShop({ id: 's1', kind: 'stall', stateId: 'surjo', lessee: 'boss', licensedUntil: '2099-01-01', items: ['rice'] });
  const post = { shopId: 's1', title: 'carry', pay: 10 };
  assert.throws(() => e.postJob(post, 'boss'), /funds/);
  e.fund({ uid: 'boss', amount: 15 });
  assert.throws(() => e.postJob(post, 'other'), /forbidden/);
  const { id } = e.postJob(post, 'boss');
  assert.throws(() => e.postJob(post, 'boss'), /funds/); // pay is reserved
  assert.throws(() => e.apply({ jobId: id }, 'boss'), /not allowed/);
  e.apply({ jobId: id }, 'w'); e.assign({ jobId: id, worker: 'w' }, 'boss'); e.submit({ jobId: id }, 'w');
  assert.throws(() => e.verify({ jobId: id }, 'w'), /forbidden/);
  e.verify({ jobId: id }, 'boss');
  assert.throws(() => e.verify({ jobId: id }, 'boss'), /forbidden/);
  assert.equal(e.wallet('w').balance, 10);
  assert.equal(e.wallet('boss').balance, 5);
});

test('Firestore writer and Render guard fail closed', async () => {
  await assert.rejects(firestoreWriter()('elections', 'e', {}), /NOT CONFIGURED/);
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  const urls: string[] = [];
  const fake = (async (url: string) => { urls.push(url); return new Response('{"access_token":"t"}'); }) as typeof fetch;
  await firestoreWriter(JSON.stringify({ project_id: 'p', client_email: 'a@b', private_key: privateKey }), fake)('elections', 'e1', { status: 'voting' });
  assert.ok(urls[1].endsWith('/projects/p/databases/(default)/documents/elections/e1'));
  assert.throws(() => loadConfig({ RENDER: 'true' }), /disk/);
});
