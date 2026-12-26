import { createHash } from 'node:crypto';

export type AuditEntry = { at: string; actor: string; action: string; ok: boolean; hash: string };
const digest = (prev: string, e: Omit<AuditEntry, 'hash'>) =>
  createHash('sha256').update(prev + JSON.stringify([e.at, e.actor, e.action, e.ok])).digest('hex');
export const intact = (log: AuditEntry[]) => log.every((e, i) => e.hash === digest(log[i - 1]?.hash ?? '', e));

export const createAudit = (entries: AuditEntry[] = []) => {
  if (!intact(entries)) throw new Error('audit log failed integrity check');
  return {
    record(actor: string, action: string, ok: boolean) {
      const e = { at: new Date().toISOString(), actor, action, ok };
      entries.push(Object.freeze({ ...e, hash: digest(entries.at(-1)?.hash ?? '', e) }));
    },
    list: () => [...entries],
  };
};
