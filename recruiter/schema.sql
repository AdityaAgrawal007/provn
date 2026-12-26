-- D1 schema for the recruiter Worker. Safe to run again. Times are milliseconds since 1970.
-- Link and delete tokens are stored only as SHA-256 hashes.
CREATE TABLE IF NOT EXISTS codes (
  code_id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  repo_url TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  draft TEXT NOT NULL,
  repo_url TEXT NOT NULL,
  demo_url TEXT,
  claimed_skills TEXT NOT NULL,
  checks TEXT NOT NULL,
  claimed_checks TEXT,
  flags TEXT NOT NULL,
  sample INTEGER NOT NULL DEFAULT 0,
  interview_hash TEXT NOT NULL UNIQUE,
  review_hash TEXT NOT NULL UNIQUE,
  manage_hash TEXT NOT NULL UNIQUE,
  decision TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS applications_created ON applications (created_at);

CREATE TABLE IF NOT EXISTS questions (
  application_id TEXT NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  prompt TEXT NOT NULL,
  file TEXT NOT NULL,
  snippet TEXT NOT NULL,
  answer TEXT,
  shown_at INTEGER,
  answered_at INTEGER,
  tab_switches INTEGER NOT NULL DEFAULT 0,
  pastes INTEGER NOT NULL DEFAULT 0,
  late INTEGER NOT NULL DEFAULT 0,
  fast INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (application_id, position)
);

-- One row per visitor, action and day. The visitor is a hash, never an IP address.
CREATE TABLE IF NOT EXISTS rate_limits (
  visitor TEXT NOT NULL,
  action TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (visitor, action, day)
);
