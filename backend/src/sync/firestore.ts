import { createSign } from 'node:crypto';
import { HttpError } from '../core/store.ts';

export type Writer = (collection: string, id: string, data: Record<string, string>) => Promise<void>;
// Server-only Firestore writes through the REST API, using a service account kept in host secrets.
export function firestoreWriter(serviceAccount?: string, http: typeof fetch = fetch): Writer {
  const sa = serviceAccount ? JSON.parse(serviceAccount) : undefined;
  return async (collection, id, data) => {
    if (!sa) throw new HttpError(503, 'Firestore sync NOT CONFIGURED');
    const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const body = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 600 })}`;
    const jwt = `${body}.${createSign('RSA-SHA256').update(body).sign(sa.private_key, 'base64url')}`;
    const t = await http('https://oauth2.googleapis.com/token', { method: 'POST',
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
    if (!t.ok) throw new HttpError(502, 'Firestore auth failed');
    const { access_token } = await t.json() as { access_token: string };
    const fields = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, { stringValue: v }]));
    const r = await http(`https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents/${collection}/${encodeURIComponent(id)}`,
      { method: 'PATCH', headers: { authorization: `Bearer ${access_token}`, 'content-type': 'application/json' }, body: JSON.stringify({ fields }) });
    if (!r.ok) throw new HttpError(502, 'Firestore write failed');
  };
}
