export type User = { id: string; email: string; passwordHash: string; suspended: boolean };
export type Session = { userId: string; expires: number };
// In-memory only: data is lost on restart. PostgreSQL adapter is not implemented yet.
export const createStore = () => ({
  users: new Map<string, User>(),
  sessions: new Map<string, Session>(),
  failures: new Map<string, { count: number; until: number }>(),
});
export type Store = ReturnType<typeof createStore>;
export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
