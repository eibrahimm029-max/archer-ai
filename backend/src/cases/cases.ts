import { createHash, randomUUID } from 'node:crypto';
import { HttpError } from '../core/store.ts';

export type Grant = { uid: string; role: string; stateId: string; scopes: string[]; expiresAt: string };
export type Case = { id: string; type: string; stateId: string; petitioner: string; against?: string; summary: string;
  evidence: { ref: string; sha256: string }[]; status: 'pending' | 'approved' | 'rejected';
  reviews: { by: string; recommendation: string }[]; locked?: boolean; reports?: { by: string; reason: string }[]; chat: { by: string; text: string; at: string }[] };
export const TYPES = ['passport', 'license', 'appeal', 'fir'];
const SCOPES = TYPES.map((t) => `review:${t}`);
const need = (ok: unknown, status = 400, msg = 'invalid request') => { if (!ok) throw new HttpError(status, msg); };
const text = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

// Rule-based triage. No language model is connected, and nothing here changes a case.
export function triage(c: Case, all: Case[]) {
  const flags: string[] = [];
  const others = all.filter((o) => o.id !== c.id);
  if (!c.evidence.length) flags.push('no evidence');
  if (others.some((o) => o.evidence.some((e) => c.evidence.some((x) => x.sha256 === e.sha256)))) flags.push('evidence reused in another case');
  if (others.some((o) => o.petitioner === c.petitioner && o.type === c.type && o.status === 'pending')) flags.push('duplicate pending case');
  if (new Set(c.reviews.map((r) => r.recommendation)).size > 1) flags.push('reviewers disagree');
  return { caseId: c.id, type: c.type, stateId: c.stateId, priority: c.against ? 'high' : 'normal',
    digest: `${c.type}: ${c.evidence.length} evidence item(s), ${c.reviews.length} review(s). ${c.summary.slice(0, 160)}`, flags };
}

export function createCases(grants: Grant[], cases: Case[], record: (actor: string, action: string, ok: boolean) => void,
  hasState: (id: string) => boolean, now = () => Date.now()) {
  const may = (uid: string, c: Case) => uid !== c.petitioner && uid !== c.against && grants.some((g) =>
    g.uid === uid && g.stateId === c.stateId && g.scopes.includes(`review:${c.type}`) && Date.parse(g.expiresAt) > now());
  const find = (id: unknown) => {
    const c = cases.find((x) => x.id === id);
    need(c, 404, 'not found');
    return c!;
  };
  const log = (actor: string, event: string, c: Case, data: unknown) =>
    record(actor, `case:${event}:${c.id}:${createHash('sha256').update(JSON.stringify(data)).digest('hex')}`, true);
  type B = Record<string, any>;

  return {
    grant(b: B) {
      const until = Date.parse(b.expiresAt);
      need(text(b.uid, 128) && text(b.role, 40) && hasState(b.stateId) && until > now() && until <= now() + 366 * 864e5);
      need(Array.isArray(b.scopes) && b.scopes.every((s: string) => SCOPES.includes(s)));
      const g = { uid: b.uid, role: b.role, stateId: b.stateId, scopes: b.scopes, expiresAt: new Date(until).toISOString() };
      revoke(g.uid, g.stateId);
      grants.push(g);
      record('owner', `grant:${g.uid}:${g.role}:${g.stateId}:${g.scopes.join(',')}:${g.expiresAt}`, true);
      return g;
    },
    revoke(b: B) { revoke(b.uid, b.stateId); record('owner', `revoke:${b.uid}:${b.stateId}`, true); return { ok: true }; },
    create(b: B, uid: string) {
      need(TYPES.includes(b.type) && hasState(b.stateId) && text(b.summary, 1000));
      need(Array.isArray(b.evidence) && b.evidence.length >= 1 && b.evidence.length <= 10 &&
        b.evidence.every((e: B) => text(e?.ref, 200) && /^[0-9a-f]{64}$/.test(e?.sha256)), 400, 'evidence required');
      need(b.against === undefined || (['appeal', 'fir'].includes(b.type) && text(b.against, 128) && b.against !== uid));
      need(cases.filter((c) => c.petitioner === uid && c.status === 'pending').length < 5, 429, 'too many pending cases');
      const c: Case = { id: randomUUID(), type: b.type, stateId: b.stateId, petitioner: uid, against: b.against, summary: b.summary,
        evidence: b.evidence.map((e: B) => ({ ref: e.ref, sha256: e.sha256 })), status: 'pending', reviews: [], chat: [] };
      cases.push(c);
      log(uid, 'create', c, c);
      return { id: c.id, status: c.status };
    },
    list: (uid: string) => cases.filter((c) => c.petitioner === uid || may(uid, c)).map(({ chat, ...c }) => c),
    review(b: B, uid: string) {
      const c = find(b.caseId);
      need(may(uid, c), 403, 'forbidden');
      need(c.status === 'pending' && ['approve', 'reject'].includes(b.recommendation) && !c.reviews.some((r) => r.by === uid), 409, 'not allowed');
      c.reviews.push({ by: uid, recommendation: b.recommendation });
      log(uid, 'review', c, b.recommendation);
      return { ok: true };
    },
    queue: () => cases.filter((c) => c.status === 'pending').map((c) => triage(c, cases))
      .sort((a, b) => Number(b.priority === 'high') - Number(a.priority === 'high') || b.flags.length - a.flags.length),
    decide(b: B) {
      const c = find(b.caseId);
      need(c.status === 'pending' && ['approved', 'rejected'].includes(b.decision) && text(b.reason, 500), 409, 'not allowed');
      c.status = b.decision;
      log('owner', b.decision, c, b.reason);
      return { id: c.id, status: c.status };
    },
    report(b: B, uid: string) {
      const c = find(b.caseId);
      need(c.status === 'approved' && (c.petitioner === uid || c.reviews.some((r) => r.by === uid)), 403, 'forbidden');
      need(text(b.reason, 300) && !c.reports?.some((r) => r.by === uid), 409, 'not allowed');
      (c.reports ??= []).push({ by: uid, reason: b.reason });
      log(uid, 'report', c, b.reason);
      return { ok: true };
    },
    reports: () => cases.filter((c) => c.reports?.length).map((c) => ({ caseId: c.id, reports: c.reports, chat: c.chat, locked: !!c.locked })),
    lock(b: B) {
      const c = find(b.caseId);
      c.locked = b.locked === true;
      log('owner', 'chat-lock', c, c.locked);
      return { ok: true };
    },
    chat(b: B, uid: string) {
      const c = find(b.caseId);
      need(c.status === 'approved' && (c.petitioner === uid || (may(uid, c) && c.reviews.some((r) => r.by === uid))), 403, 'forbidden');
      if (b.text !== undefined) {
        need(!c.locked, 403, 'chat locked');
        need(text(b.text, 500) && c.chat.length < 200);
        c.chat.push({ by: uid, text: b.text, at: new Date(now()).toISOString() });
        log(uid, 'chat', c, b.text);
      }
      return c.chat;
    },
  };
  function revoke(uid: string, stateId: string) {
    for (let i = grants.length - 1; i >= 0; i--) if (grants[i].uid === uid && grants[i].stateId === stateId) grants.splice(i, 1);
  }
}
