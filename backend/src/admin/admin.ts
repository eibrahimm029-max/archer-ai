import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { verify } from '../auth/auth.ts';
import { HttpError } from '../core/store.ts';

export type AdminConfig = { email: string; passwordHash: string; totpHex: string; secret: string };

// RFC 6238 TOTP (SHA-1, 30 s, 6 digits)
export function totp(hex: string, step: number) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', Buffer.from(hex, 'hex')).update(msg).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1e6).padStart(6, '0');
}

export function createAdmin(cfg?: AdminConfig, now = () => Date.now()) {
  if (cfg && (cfg.secret.length < 32 || !/^[0-9a-f]{40,}$/i.test(cfg.totpHex))) throw new Error('weak admin config');
  const sessions = new Map<string, number>();
  let lastStep = 0, fails = 0, lockedUntil = 0;
  const token = (h = '') => h.replace('Bearer ', '');
  return {
    login(email: unknown, password: unknown, code: unknown) {
      if (!cfg) throw new HttpError(503, 'admin NOT CONFIGURED');
      if (lockedUntil > now()) throw new HttpError(429, 'too many attempts');
      const current = Math.floor(now() / 30000);
      const step = [current, current - 1].find((s) => s > lastStep && totp(cfg.totpHex, s) === code);
      const pwOk = typeof password === 'string' && password.length <= 128 && verify(password, cfg.passwordHash);
      if (email !== cfg.email || !pwOk || step === undefined) {
        if (++fails >= 5) { lockedUntil = now() + 15 * 6e4; fails = 0; }
        throw new HttpError(401, 'invalid credentials');
      }
      lastStep = step; fails = 0;
      const id = randomBytes(32).toString('base64url');
      sessions.set(createHmac('sha256', cfg.secret).update(id).digest('hex'), now() + 10 * 6e4);
      return { adminToken: id };
    },
    require(header?: string) {
      const key = cfg && createHmac('sha256', cfg.secret).update(token(header)).digest('hex');
      if (!key || !((sessions.get(key) ?? 0) > now())) throw new HttpError(401, 'unauthorized');
    },
    logout(header?: string) {
      if (cfg) sessions.delete(createHmac('sha256', cfg.secret).update(token(header)).digest('hex'));
    },
  };
}
