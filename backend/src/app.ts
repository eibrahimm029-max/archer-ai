import { createServer, type IncomingMessage } from 'node:http';
import { createAdmin, type AdminConfig } from './admin/admin.ts';
import { createEconomy, type Economy } from './economy/economy.ts';
import { firestoreWriter } from './sync/firestore.ts';
import { createAudit } from './audit/audit.ts';
import { createCases, type Case, type Grant } from './cases/cases.ts';
import { createAuth } from './auth/auth.ts';
import { firebaseVerifier } from './auth/firebase.ts';
import { createStore, HttpError } from './core/store.ts';
import { createSessionMemory, recall, summarize, type Fact } from './memory/memory.ts';
import { can, ROLES, type Assignment } from './permissions/rbac.ts';
import { noPersistence } from './persistence/persistence.ts';
import { NATIONS } from './world/nations.ts';

type Body = Record<string, unknown>;
async function json(req: IncomingMessage): Promise<Body> {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) throw new HttpError(413, 'body too large');
  }
  try { return JSON.parse(raw || '{}') ?? {}; } catch { throw new HttpError(400, 'invalid JSON'); }
}
const need = (ok: unknown, status = 400, msg = 'invalid request') => { if (!ok) throw new HttpError(status, msg); };
const SCOPE = /^state:[\w-]+(\/[a-z]+:[\w-]+)*$/;

export function createApp(secret: string, owner?: AdminConfig, { persistence = noPersistence, origins = [] as string[], firebase = firebaseVerifier(undefined), write = firestoreWriter() } = {}) {
  need(!owner || owner.secret !== secret, 500, 'admin and user secrets must differ');
  const saved = persistence.load() ?? {};
  const store = createStore();
  store.users = new Map(saved.users);
  store.sessions = new Map(saved.sessions);
  const roles: Record<string, string[]> = saved.roles ?? structuredClone(ROLES);
  const states = new Map<string, { name: string; tier: number }>(saved.states ?? NATIONS);
  const membership = new Map<string, string>(saved.membership);
  const assignments = new Map<string, Assignment[]>(saved.assignments);
  const budgets = new Map<string, number>(saved.budgets);
  const licenses = new Map<string, string>(saved.licenses); // licenseId -> userId
  const facts: Fact[] = saved.facts ?? [];
  const session = createSessionMemory();
  const audit = createAudit(saved.audit);
  const auth = createAuth(store, secret);
  const admin = createAdmin(owner);
  const grants: Grant[] = saved.grants ?? [];
  const caseList: Case[] = saved.cases ?? [];
  const cases = createCases(grants, caseList, audit.record, (id) => states.has(id));
  const econ: Economy = saved.economy ?? { shops: [], jobs: [], ledger: [] };
  const eco = createEconomy(econ, audit.record, (id) => states.has(id));
  const sync = async (collection: string, id: unknown, data: Record<string, unknown>) => {
    need(/^[\w-]{1,128}$/.test(String(id)) && Object.values(data).every((v) => typeof v === 'string' && /^[\w-]{1,128}$/.test(v)));
    await write(collection, String(id), data as Record<string, string>);
    return { ok: true };
  };
  const save = () => persistence.save({ users: [...store.users], sessions: [...store.sessions], roles, states: [...states],
    membership: [...membership], assignments: [...assignments], budgets: [...budgets], licenses: [...licenses],
    facts, grants, cases: caseList, economy: econ, audit: audit.list() });
  const userByEmail = (email: unknown) => store.users.get(String(email).toLowerCase());

  // Every route declares its access level. Anything not listed here is refused.
  type Handler = (b: Body, userId: string, header?: string) => unknown;
  const routes: Record<string, ['public' | 'user' | 'admin' | 'firebase', Handler]> = {
    'GET /health': ['public', () => ({ api: 'CONNECTED', database: 'NOT CONFIGURED' })],
    'GET /firebase/me': ['firebase', (_b, uid) => ({ uid })],
    'PUT /admin/grants': ['admin', (b) => cases.grant(b)],
    'PUT /admin/grants/revoke': ['admin', (b) => cases.revoke(b)],
    'GET /admin/queue': ['admin', () => cases.queue()],
    'PUT /admin/cases/decide': ['admin', (b) => cases.decide(b)],
    'POST /cases': ['firebase', (b, uid) => cases.create(b, uid)],
    'POST /cases/list': ['firebase', (_b, uid) => cases.list(uid)],
    'POST /cases/review': ['firebase', (b, uid) => cases.review(b, uid)],
    'POST /cases/chat': ['firebase', (b, uid) => cases.chat(b, uid)],
    'PUT /admin/elections': ['admin', (b) => {
      need(states.has(String(b.stateId)) && ['nominations', 'voting', 'closed'].includes(String(b.status)));
      return sync('elections', b.id, { stateId: b.stateId, status: b.status });
    }],
    'PUT /admin/memberships': ['admin', (b) => {
      need(states.has(String(b.stateId)));
      return sync('memberships', b.uid, { stateId: b.stateId });
    }],
    'PUT /admin/candidacies': ['admin', (b) => {
      need(['approved', 'rejected'].includes(String(b.status)));
      return sync('candidacies', `${b.electionId}_${b.uid}`, { electionId: b.electionId, uid: b.uid, status: b.status });
    }],
    'PUT /admin/shops': ['admin', (b) => eco.putShop(b)],
    'PUT /admin/fund': ['admin', (b) => eco.fund(b)],
    'GET /admin/reports': ['admin', () => cases.reports()],
    'PUT /admin/cases/chat-lock': ['admin', (b) => cases.lock(b)],
    'POST /cases/report': ['firebase', (b, uid) => cases.report(b, uid)],
    'POST /shops/list': ['firebase', () => eco.shops()],
    'POST /jobs/list': ['firebase', (_b, uid) => eco.jobs(uid)],
    'POST /jobs': ['firebase', (b, uid) => eco.postJob(b, uid)],
    'POST /jobs/apply': ['firebase', (b, uid) => eco.apply(b, uid)],
    'POST /jobs/assign': ['firebase', (b, uid) => eco.assign(b, uid)],
    'POST /jobs/submit': ['firebase', (b, uid) => eco.submit(b, uid)],
    'POST /jobs/verify': ['firebase', (b, uid) => eco.verify(b, uid)],
    'POST /wallet': ['firebase', (_b, uid) => eco.wallet(uid)],
    'GET /states': ['public', () => [...states].map(([id, s]) => ({ id, ...s }))],
    'POST /auth/register': ['public', (b) => auth.register(b.email, b.password)],
    'POST /auth/login': ['public', (b) => auth.login(b.email, b.password)],
    'POST /auth/refresh': ['public', (b) => auth.refresh(b.refreshToken)],
    'POST /auth/logout': ['user', (_b, _u, h) => { auth.logout(auth.authenticate((h ?? '').replace('Bearer ', '')).sid); return { ok: true }; }],
    'GET /me': ['user', (_b, u) => ({ userId: u, state: membership.get(u) ?? null, roles: assignments.get(u) ?? [], lastNote: session.get(u) ?? null })],
    'POST /me/state': ['user', (b, u) => {
      need(states.has(String(b.stateId)), 400, 'unknown state');
      need(!membership.has(u), 409, 'transfer not implemented');
      membership.set(u, String(b.stateId));
      return { state: b.stateId };
    }],
    'GET /me/memory': ['user', (_b, u) => recall(facts, u, membership.get(u) ?? '')],
    'POST /trade/record': ['user', (b, u) => {
      const nation = membership.get(u);
      need(nation && licenses.get(String(b.licenseId)) === u, 403, 'forbidden');
      need(typeof b.note === 'string' && b.note.length <= 200);
      need(recall(facts, u, nation!).length < 100, 409, 'memory full');
      facts.push({ nation: nation!, owner: u, kind: 'trade', note: b.note as string, at: new Date().toISOString() });
      session.set(u, b.note);
      return { ok: true };
    }],
    'PUT /government/union-budget': ['user', (b, u) => {
      const scope = String(b.scope);
      need(/^state:[\w-]+\/district:[\w-]+\/union:[\w-]+$/.test(scope), 400, 'invalid scope');
      need(can(assignments.get(u) ?? [], 'union.budget.manage', scope, roles), 403, 'forbidden');
      need(Number.isSafeInteger(b.amount) && (b.amount as number) >= 0, 400, 'invalid amount');
      budgets.set(scope, b.amount as number);
      return { scope, amount: b.amount };
    }],
    'GET /admin/audit': ['admin', () => audit.list().slice(-200)],
    'GET /admin/learning': ['admin', () => summarize(audit.list())],
    'POST /admin/logout': ['admin', (_b, _u, h) => { admin.logout(h); return { ok: true }; }],
    'PUT /admin/states': ['admin', (b) => {
      const tier = Number(b.tier);
      need(/^[a-z-]{2,30}$/.test(String(b.id)) && typeof b.name === 'string' && [1, 2, 3, 4, 5].includes(tier));
      need(states.has(String(b.id)) || states.size < 60, 409, 'nation limit is 60');
      states.set(String(b.id), { name: String(b.name).slice(0, 60), tier });
      return { ok: true };
    }],
    'PUT /admin/roles': ['admin', (b) => {
      const known = new Set(Object.values(ROLES).flat());
      need(Object.hasOwn(roles, String(b.role)) && Array.isArray(b.actions) && b.actions.every((x) => known.has(x)));
      roles[String(b.role)] = b.actions as string[];
      return { ok: true };
    }],
    'PUT /admin/assignments': ['admin', (b) => {
      const user = userByEmail(b.email);
      need(user && Object.hasOwn(roles, String(b.role)) && SCOPE.test(String(b.scope)));
      assignments.set(user!.id, [{ role: String(b.role), scope: String(b.scope) }]);
      return { ok: true };
    }],
    'PUT /admin/licenses': ['admin', (b) => {
      const user = userByEmail(b.email);
      need(user && /^[\w-]{3,40}$/.test(String(b.licenseId)));
      licenses.set(String(b.licenseId), user!.id);
      return { ok: true };
    }],
    'PUT /admin/suspend': ['admin', (b) => {
      const user = userByEmail(b.email);
      need(user && typeof b.suspended === 'boolean');
      user!.suspended = b.suspended as boolean;
      return { ok: true };
    }],
  };

  return createServer(async (req, res) => {
    const route = `${req.method} ${req.url}`;
    const origin = req.headers.origin;
    const send = (status: number, data: unknown) => res.writeHead(status, {
      'content-type': 'application/json',
      ...(origin && origins.includes(origin) && { 'access-control-allow-origin': origin, vary: 'Origin',
        'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PUT' }),
    }).end(JSON.stringify(data));
    let actor = 'anonymous';
    let label = 'unknown route';
    try {
      need(!origin || origins.includes(origin), 403, 'origin not allowed');
      if (req.method === 'OPTIONS') return send(200, {});
      const b = req.method === 'GET' ? {} : await json(req);
      if (route === 'POST /admin/login') {
        label = route;
        const result = admin.login(b.email, b.password, b.code);
        audit.record('owner', route, true); save();
        return send(200, result);
      }
      need(Object.hasOwn(routes, route), 404, 'not found');
      label = route;
      const [access, handler] = routes[route];
      const header = req.headers.authorization;
      if (access === 'user') actor = auth.authenticate((header ?? '').replace('Bearer ', '')).userId;
      if (access === 'admin') { admin.require(header); actor = 'owner'; }
      if (access === 'firebase') actor = await firebase((header ?? '').replace('Bearer ', ''));
      const result = await handler(b, actor, header);
      if (req.method !== 'GET') { audit.record(actor, route, true); save(); }
      send(req.url === '/auth/register' ? 201 : 200, result);
    } catch (err) {
      const known = err instanceof HttpError;
      if (!known) console.error(err);
      try { audit.record(actor, label, false); save(); } catch (e) { console.error(e); }
      send(known ? err.status : 500, { error: known ? err.message : 'internal error' });
    }
  });
}
