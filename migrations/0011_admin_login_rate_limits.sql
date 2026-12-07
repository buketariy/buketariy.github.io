-- Privacy-preserving admin login throttling.
-- Only a SHA-256 digest of the connecting IP is stored; raw IP addresses are never persisted.
CREATE TABLE IF NOT EXISTS admin_login_rate_limits (
  ip_hash TEXT NOT NULL,
  window_15m INTEGER NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count BETWEEN 1 AND 5),
  PRIMARY KEY (ip_hash, window_15m)
);
CREATE INDEX IF NOT EXISTS idx_admin_login_rate_limits_window ON admin_login_rate_limits(window_15m);
