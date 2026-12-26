import { createPublicKey, verify } from 'node:crypto';
import { HttpError } from '../core/store.ts';

const CERTS = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
export async function googleCerts(): Promise<Record<string, string>> {
  const r = await fetch(CERTS);
  if (!r.ok) throw new Error('cannot load Google certificates');
  return await r.json() as Record<string, string>;
}
// Verifies a Firebase ID token. It does not check revocation (that needs the Admin SDK).
export function firebaseVerifier(projectId: string | undefined, certs = googleCerts) {
  return async (token: string): Promise<string> => {
    if (!projectId) throw new HttpError(503, 'Firebase NOT CONFIGURED');
    try {
      const [h, p, s] = token.split('.');
      const read = (v: string) => JSON.parse(Buffer.from(v, 'base64url').toString());
      const head = read(h), c = read(p), now = Date.now() / 1000;
      const cert = (await certs())[head.kid];
      if (head.alg === 'RS256' && cert && c.aud === projectId && c.iss === `https://securetoken.google.com/${projectId}` &&
        c.exp > now && c.iat <= now + 60 && c.auth_time <= now + 60 && typeof c.sub === 'string' && c.sub && c.suspended !== true &&
        verify('RSA-SHA256', Buffer.from(`${h}.${p}`), createPublicKey(cert), Buffer.from(s, 'base64url'))) return c.sub;
    } catch { /* fall through to refusal */ }
    throw new HttpError(401, 'unauthorized');
  };
}
