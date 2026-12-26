import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

// Boundary for storage. A PostgreSQL adapter is not implemented; it would replace this file adapter.
export type Persistence = { load(): any; save(data: unknown): void };
export const noPersistence: Persistence = { load: () => undefined, save: () => {} };
export const filePersistence = (path: string): Persistence => ({
  load: () => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined),
  save(data) {
    writeFileSync(`${path}.tmp`, JSON.stringify(data), { mode: 0o600 });
    renameSync(`${path}.tmp`, path);
  },
});
