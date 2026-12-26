import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCases, type Case, type Grant } from '../src/cases/cases.ts';
import { createApp } from '../src/app.ts';

test('scoped expiring review, triage and approved-only chat', () => {
  let time = Date.parse('2027-01-01');
  const grants: Grant[] = [], cases: Case[] = [], log: string[] = [];
  const s = createCases(grants, cases, (_a, action) => log.push(action), (id) => id === 'surjo', () => time);
  const body = { type: 'fir', stateId: 'surjo', summary: 'complaint', against: 'boss', evidence: [{ ref: 'photo-1', sha256: 'a'.repeat(64) }] };
  const { id } = s.create(body, 'citizen');
  assert.throws(() => s.create({ ...body, evidence: [] }, 'citizen'), /evidence/);
  for (const uid of ['officer', 'boss']) s.grant({ uid, role: 'POLICE_OFFICER', stateId: 'surjo', scopes: ['review:fir'], expiresAt: '2027-02-01' });
  assert.throws(() => s.review({ caseId: id, recommendation: 'approve' }, 'boss'), /forbidden/);
  assert.throws(() => s.review({ caseId: id, recommendation: 'approve' }, 'stranger'), /forbidden/);
  s.review({ caseId: id, recommendation: 'approve' }, 'officer');
  assert.throws(() => s.chat({ caseId: id, text: 'hi' }, 'citizen'), /forbidden/);
  s.create(body, 'other');
  assert.ok(s.queue()[0].flags.includes('evidence reused in another case'));
  assert.equal(cases[0].status, 'pending');
  s.decide({ caseId: id, decision: 'approved', reason: 'checked' });
  assert.equal(s.chat({ caseId: id, text: 'hi' }, 'citizen').length, 1);
  assert.equal(s.chat({ caseId: id }, 'officer').length, 1);
  assert.throws(() => s.chat({ caseId: id }, 'boss'), /forbidden/);
  time = Date.parse('2027-03-01');
  assert.throws(() => s.chat({ caseId: id }, 'officer'), /forbidden/);
  assert.ok(log.some((a) => a.startsWith(`case:approved:${id}:`)));
});

test('case routes refuse missing tokens and non-owners', async () => {
  const app = createApp('u'.repeat(32), undefined, { firebase: async (t) => { if (t !== 'ok') throw new Error('no'); return 'u1'; } }).listen(0);
  const url = `http://localhost:${(app.address() as { port: number }).port}`;
  try {
    assert.notEqual((await fetch(url + '/cases/list', { method: 'POST' })).status, 200);
    assert.equal((await fetch(url + '/cases/list', { method: 'POST', headers: { authorization: 'Bearer ok' } })).status, 200);
    assert.equal((await fetch(url + '/admin/queue', { headers: { authorization: 'Bearer ok' } })).status, 401);
  } finally { app.close(); }
});
