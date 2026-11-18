-- Jebel Ali Business Hub - database tables (Cloudflare D1)
-- Paste this whole file into the D1 Console once and press Execute.

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  company TEXT,
  pass_hash TEXT NOT NULL,
  pass_salt TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- One free ad per WhatsApp number, ever (kept even if a user is deleted)
CREATE TABLE IF NOT EXISTS free_used (
  phone TEXT PRIMARY KEY,
  used_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Ad packages: free (3 ads, no expiry), basic (20 ads / 90 days), pro (50 ads / 90 days)
CREATE TABLE IF NOT EXISTS credits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  plan TEXT NOT NULL,
  ads_total INTEGER NOT NULL,
  ads_used INTEGER NOT NULL DEFAULT 0,
  price_usd REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL,            -- pending | active | rejected
  payment_ref TEXT,
  created_at INTEGER NOT NULL,
  activated_at INTEGER,
  expires_at INTEGER               -- NULL = never expires (free ad)
);

CREATE TABLE IF NOT EXISTS ads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  credit_id INTEGER NOT NULL,
  ad_type TEXT NOT NULL DEFAULT 'sale',   -- sale | buy
  region TEXT NOT NULL DEFAULT '',        -- market where the seller wants to sell (empty for buy requests)
  product TEXT NOT NULL,
  specification TEXT,
  origin TEXT,
  quantity TEXT NOT NULL,
  price TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL,
  payment TEXT NOT NULL,
  details TEXT,                           -- optional 'More details'
  whatsapp TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Other',
  photo_id INTEGER,
  ai_note TEXT,
  status TEXT NOT NULL,            -- pending | approved | rejected
  created_at INTEGER NOT NULL,
  approved_at INTEGER,
  expires_at INTEGER               -- approved_at + 3 days
);

CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mime TEXT NOT NULL,
  data TEXT NOT NULL               -- base64
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);


CREATE INDEX IF NOT EXISTS idx_ads_board ON ads (status, expires_at);
CREATE INDEX IF NOT EXISTS idx_ads_user ON ads (user_id);
CREATE INDEX IF NOT EXISTS idx_credits_user ON credits (user_id, status);
