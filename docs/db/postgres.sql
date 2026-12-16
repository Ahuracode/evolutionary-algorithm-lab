-- Postgres schema (v6): same tables as SQLite migrations/001_init.sql.
-- To switch: implement server/db.mjs functions over `pg` Pool with these
-- tables; boolean/bigint types already adjusted. Run once on empty DB.

CREATE TABLE IF NOT EXISTS orgs(
  id BIGSERIAL PRIMARY KEY, name TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free', stripe_customer_id TEXT,
  created_at TEXT NOT NULL DEFAULT (now()));
CREATE TABLE IF NOT EXISTS users(
  id BIGSERIAL PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES orgs(id),
  email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'manager' CHECK(role IN ('admin','manager','viewer')),
  email_verified BOOLEAN NOT NULL DEFAULT false,
  is_platform_admin BOOLEAN NOT NULL DEFAULT false,
  created_at TEXT NOT NULL DEFAULT (now()));
CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at BIGINT NOT NULL, created_at TEXT NOT NULL DEFAULT (now()));
CREATE TABLE IF NOT EXISTS api_keys(
  id BIGSERIAL PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES orgs(id), name TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE, revoked BOOLEAN NOT NULL DEFAULT false,
  created_at TEXT NOT NULL DEFAULT (now()), last_used_at TEXT);
CREATE TABLE IF NOT EXISTS usage_events(
  id BIGSERIAL PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES orgs(id), tool TEXT NOT NULL,
  units INTEGER NOT NULL DEFAULT 1, at TEXT NOT NULL DEFAULT (now()));
CREATE TABLE IF NOT EXISTS audit_log(
  id BIGSERIAL PRIMARY KEY, org_id INTEGER, user_id INTEGER,
  action TEXT NOT NULL, detail TEXT, at TEXT NOT NULL DEFAULT (now()));
CREATE TABLE IF NOT EXISTS auth_tokens(
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK(kind IN ('verify','reset')),
  token_hash TEXT NOT NULL UNIQUE, expires_at BIGINT NOT NULL,
  used BOOLEAN NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS subscriptions(
  org_id INTEGER PRIMARY KEY REFERENCES orgs(id), plan TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active', stripe_subscription_id TEXT,
  current_period_end TEXT, updated_at TEXT NOT NULL DEFAULT (now()));
CREATE TABLE IF NOT EXISTS invoices(
  id BIGSERIAL PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES orgs(id), amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'usd', status TEXT NOT NULL,
  stripe_invoice_id TEXT, hosted_url TEXT,
  created_at TEXT NOT NULL DEFAULT (now()));
CREATE INDEX IF NOT EXISTS idx_usage_org_at ON usage_events(org_id, at);
CREATE INDEX IF NOT EXISTS idx_audit_org ON audit_log(org_id, id);
CREATE INDEX IF NOT EXISTS idx_users_org ON users(org_id);
