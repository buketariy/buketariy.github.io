-- Privacy-preserving per-IP rate limit for public order submissions.
-- Only a SHA-256 digest of the connecting IP is stored; raw IP addresses are never persisted.
CREATE TABLE IF NOT EXISTS public_order_rate_limits (
  ip_hash TEXT NOT NULL,
  window_minute INTEGER NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count BETWEEN 1 AND 5),
  PRIMARY KEY (ip_hash, window_minute)
);
CREATE INDEX IF NOT EXISTS idx_public_order_rate_limits_window ON public_order_rate_limits(window_minute);
