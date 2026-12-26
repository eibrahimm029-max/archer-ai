import { randomUUID } from 'node:crypto';
import { HttpError } from '../core/store.ts';

export const SHAPES = { stall: [3, 3], workshop: [8, 6], civic: [20, 15], cargo_hub: [40, 30] } as const;
export type Shop = { id: string; kind: keyof typeof SHAPES; footprint: readonly number[]; stateId: string; lessee: string; licensedUntil: string; items: string[] };
export type Job = { id: string; shopId: string; employer: string; title: string; pay: number; applicants: string[]; worker?: string; status: 'open' | 'assigned' | 'submitted' | 'paid' };
export type Entry = { at: string; from: string; to: string; amount: number; ref: string };
export type Economy = { shops: Shop[]; jobs: Job[]; ledger: Entry[] };

const need = (ok: unknown, status = 400, msg = 'invalid request') => { if (!ok) throw new HttpError(status, msg); };
const str = (v: unknown, max = 128) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const amountOk = (v: unknown) => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= 1_000_000;

export function createEconomy(db: Economy, record: (a: string, action: string, ok: boolean) => void, hasState: (id: string) => boolean) {
  type B = Record<string, any>;
  const balance = (uid: string) => db.ledger.reduce((n, e) => n + (e.to === uid ? e.amount : 0) - (e.from === uid ? e.amount : 0), 0);
  const reserved = (uid: string) => db.jobs.filter((j) => j.employer === uid && j.status !== 'paid').reduce((n, j) => n + j.pay, 0);
  const post = (from: string, to: string, amount: number, ref: string) => {
    db.ledger.push({ at: new Date().toISOString(), from, to, amount, ref });
    record(from, `ledger:${to}:${amount}:${ref}`, true);
  };
  const licensed = (s?: Shop) => !!s && Date.parse(s.licensedUntil) > Date.now();
  const job = (id: unknown) => { const j = db.jobs.find((x) => x.id === id); need(j, 404, 'not found'); return j!; };

  return {
    putShop(b: B) {
      need(str(b.id, 40) && Object.hasOwn(SHAPES, b.kind) && hasState(b.stateId) && str(b.lessee) && Date.parse(b.licensedUntil) > Date.now());
      need(Array.isArray(b.items) && b.items.length <= 50 && b.items.every((i: unknown) => str(i, 40)));
      const shop: Shop = { id: b.id, kind: b.kind, footprint: SHAPES[b.kind as keyof typeof SHAPES], stateId: b.stateId,
        lessee: b.lessee, licensedUntil: new Date(b.licensedUntil).toISOString(), items: b.items };
      db.shops = db.shops.filter((s) => s.id !== shop.id).concat(shop);
      record('owner', `shop:${shop.id}:${shop.lessee}:${shop.licensedUntil}`, true);
      return shop;
    },
    fund(b: B) { need(str(b.uid) && b.uid !== 'treasury' && amountOk(b.amount)); post('treasury', b.uid, b.amount, 'grant'); return { balance: balance(b.uid) }; },
    shops: () => db.shops,
    jobs: (uid: string) => db.jobs.map(({ applicants, ...j }) => ({ ...j, applied: applicants.includes(uid),
      ...(j.employer === uid && { applicants }) })),
    wallet: (uid: string) => ({ balance: balance(uid), entries: db.ledger.filter((e) => e.from === uid || e.to === uid).slice(-50) }),
    postJob(b: B, uid: string) {
      const shop = db.shops.find((s) => s.id === b.shopId);
      need(shop?.lessee === uid && licensed(shop), 403, 'forbidden');
      need(str(b.title, 80) && amountOk(b.pay));
      need(balance(uid) - reserved(uid) >= b.pay, 409, 'insufficient funds');
      const j: Job = { id: randomUUID(), shopId: shop!.id, employer: uid, title: b.title, pay: b.pay, applicants: [], status: 'open' };
      db.jobs.push(j);
      return { id: j.id };
    },
    apply(b: B, uid: string) {
      const j = job(b.jobId);
      need(j.status === 'open' && j.employer !== uid && !j.applicants.includes(uid) && j.applicants.length < 100, 409, 'not allowed');
      j.applicants.push(uid);
      return { ok: true };
    },
    assign(b: B, uid: string) {
      const j = job(b.jobId);
      need(j.employer === uid && j.status === 'open' && j.applicants.includes(b.worker), 403, 'forbidden');
      j.worker = b.worker; j.status = 'assigned';
      return { ok: true };
    },
    submit(b: B, uid: string) {
      const j = job(b.jobId);
      need(j.worker === uid && j.status === 'assigned', 403, 'forbidden');
      j.status = 'submitted';
      return { ok: true };
    },
    verify(b: B, uid: string) {
      const j = job(b.jobId);
      need(j.employer === uid && j.status === 'submitted', 403, 'forbidden'); // status blocks double payment
      post(uid, j.worker!, j.pay, `job:${j.id}`);
      j.status = 'paid';
      return { ok: true };
    },
  };
}
