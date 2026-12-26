export function loadConfig(env: Record<string, string | undefined>) {
  const origins = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (origins.includes('*')) throw new Error('wildcard origin is not allowed');
  const o = [env.OWNER_EMAIL, env.OWNER_PASSWORD_HASH, env.OWNER_TOTP_SECRET, env.ADMIN_TOKEN_SECRET];
  if (o.some(Boolean) && !o.every(Boolean)) throw new Error('owner configuration is incomplete');
  if (env.RENDER && !env.DATA_FILE?.startsWith('/var/data/')) throw new Error('on Render, DATA_FILE must be on the disk at /var/data');
  return {
    port: Number(env.PORT ?? 3000),
    secret: env.TOKEN_SECRET ?? '',
    owner: o[0] ? { email: o[0], passwordHash: o[1]!, totpHex: o[2]!, secret: o[3]! } : undefined,
    origins,
    firebaseProjectId: env.FIREBASE_PROJECT_ID,
    dataFile: env.DATA_FILE,
  };
}
