-- InvoicePro ShivTrix - Cloudflare D1 Multi-Tenant SaaS Schema
CREATE TABLE IF NOT EXISTS clients (
  client_id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  business_name TEXT NOT NULL,
  owner_name TEXT DEFAULT '',
  email TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  plan_type TEXT DEFAULT 'TRIAL', -- 'TRIAL' (7 days) or 'PAID'
  trial_days INTEGER DEFAULT 7,
  created_epoch_ms INTEGER NOT NULL,
  expires_epoch_ms INTEGER NOT NULL,
  status TEXT DEFAULT 'ACTIVE', -- 'ACTIVE' or 'SUSPENDED'
  app_data_json TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  role TEXT NOT NULL, -- 'SUPER' or 'CLIENT'
  client_id TEXT NOT NULL,
  username TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_clients_username ON clients(username);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
