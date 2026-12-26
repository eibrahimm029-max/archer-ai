import { createHash, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { HttpError, type Store } from '../core/store.ts';

const sha = (v: string) => createHash('sha256').update(v).digest('hex');
const sign = (v: string, key: string) => createHmac('sha256', key).update(v).digest('base64url');
const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

export const hash = (pw: string, salt = randomBytes(16).toString('hex')) =>
  `${salt}:${scryptSync(pw, salt, 64).toString('hex')}`;
export const verify = (pw: string, stored: string) =>
  same(Buffer.from(hash(pw, stored.split(':')[0])), Buffer.from(stored));
const DUMMY = hash('dummy-password');

function parse(email: unknown, password: unknown) {
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
    throw new HttpError(400, 'invalid email');
  if (typeof password !== 'string' || password.length < 10 || password.length > 128)
    throw new HttpError(400, 'password must be 10-128 characters');
  return { email: email.trim().toLowerCase(), password };
}

export function createAuth(store: Store, secret: string, now = () => Date.now()) {
  if (secret.length < 32) throw new Error('TOKEN_SECRET must be at least 32 characters');

  const issue = (userId: string) => {
    const refreshToken = randomBytes(32).toString('base64url');
    const sid = sha(refreshToken);
    store.sessions.set(sid, { userId, expires: now() + 30 * 864e5 });
    const body = Buffer.from(JSON.stringify({ sub: userId, sid, exp: now() + 15 * 6e4 })).toString('base64url');
    return { accessToken: `${body}.${sign(body, secret)}`, refreshToken };
  };

  return {
    register(e: unknown, p: unknown) {
      const { email, password } = parse(e, p);
      if (store.users.has(email)) throw new HttpError(409, 'email already registered');
      const id = randomUUID();
      store.users.set(email, { id, email, passwordHash: hash(password), suspended: false });
      return { id, email };
    },
    login(e: unknown, p: unknown) {
      const { email, password } = parse(e, p);
      const f = store.failures.get(email);
      if (f && f.count >= 5 && f.until > now()) throw new HttpError(429, 'too many attempts');
      const user = store.users.get(email);
      const ok = verify(password, user?.passwordHash ?? DUMMY);
      if (!user || !ok || user.suspended) {
        const count = f && f.until > now() ? f.count + 1 : 1;
        store.failures.set(email, { count, until: now() + 15 * 6e4 });
        throw new HttpError(401, 'invalid credentials');
      }
      store.failures.delete(email);
      return issue(user.id);
    },
    authenticate(token: string) {
      const [body = '', mac = ''] = token.split('.');
      if (!same(Buffer.from(mac), Buffer.from(sign(body, secret)))) throw new HttpError(401, 'unauthorized');
      const { sub, sid, exp } = JSON.parse(Buffer.from(body, 'base64url').toString());
      const user = [...store.users.values()].find((u) => u.id === sub);
      if (exp <= now() || !store.sessions.has(sid) || !user || user.suspended) throw new HttpError(401, 'unauthorized');
      return { userId: sub as string, sid: sid as string };
    },
    refresh(token: unknown) {
      const sid = sha(String(token));
      const s = store.sessions.get(sid);
      store.sessions.delete(sid); // single use
      const u = [...store.users.values()].find((x) => x.id === s?.userId);
      if (!s || s.expires <= now() || !u || u.suspended) throw new HttpError(401, 'unauthorized');
      return issue(s.userId);
    },
    logout(sid: string) { store.sessions.delete(sid); },
  };
}
