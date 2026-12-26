CREATE TABLE users (
  id UUID PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  suspended BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY, user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE role_assignments (
  user_id UUID NOT NULL REFERENCES users(id), role TEXT NOT NULL, scope TEXT NOT NULL,
  PRIMARY KEY (user_id, role, scope));
CREATE TABLE audit_log (
  id BIGSERIAL PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor TEXT NOT NULL, action TEXT NOT NULL, ok BOOLEAN NOT NULL);
