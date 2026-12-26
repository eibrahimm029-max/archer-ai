export type Kind = 'trade' | 'court' | 'fir' | 'lease';
export type Fact = { nation: string; owner: string; kind: Kind; note: string; at: string };

// Short-lived working memory; never persisted.
export function createSessionMemory(ttl = 15 * 6e4, now = () => Date.now()) {
  const m = new Map<string, { value: unknown; until: number }>();
  return {
    set: (k: string, value: unknown) => void m.set(k, { value, until: now() + ttl }),
    get: (k: string) => ((m.get(k)?.until ?? 0) > now() ? m.get(k)!.value : (m.delete(k), undefined)),
  };
}
// Nation memory: callers see only their own records.
export const recall = (facts: Fact[], owner: string, nation: string) =>
  facts.filter((f) => f.owner === owner && f.nation === nation);
// Institutional "learning": plain counts of audited decisions, not AI.
export function summarize(log: { action: string; ok: boolean }[]) {
  const out: Record<string, { allowed: number; denied: number }> = {};
  for (const e of log) (out[e.action] ??= { allowed: 0, denied: 0 })[e.ok ? 'allowed' : 'denied']++;
  return out;
}
