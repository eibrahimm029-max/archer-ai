// Usage: OWNER_PASSWORD='...' node scripts/owner-setup.ts
import { randomBytes } from 'node:crypto';
import { hash } from '../src/auth/auth.ts';
const pw = process.env.OWNER_PASSWORD ?? '';
if (pw.length < 14) throw new Error('use 14+ characters');
const key = randomBytes(20);
const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const bits = [...key].map((b) => b.toString(2).padStart(8, '0')).join('');
console.log(`OWNER_PASSWORD_HASH=${hash(pw)}`);
console.log(`OWNER_TOTP_SECRET=${key.toString('hex')}`);
console.log(`Authenticator app key: ${bits.match(/.{5}/g)!.map((c) => abc[parseInt(c, 2)]).join('')}`);
