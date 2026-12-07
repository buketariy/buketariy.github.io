-- ONE-TIME REPAIR for the existing buketariy-orders D1 database.
-- Generated against the sqlite_master snapshot supplied on 2026-12-07.
--
-- IMPORTANT:
-- 1) Export/backup the remote D1 database before running this file.
-- 2) This is NOT a Wrangler numbered migration and must NOT be run twice.
-- 3) Existing orders.order_description and orders.recipient_phone are already present;
--    migrations 0002 and 0003 are intentionally excluded.
-- 4) admin_login_rate_limits and idx_admin_login_rate_limits_window already exist;
--    migration 0011 is intentionally excluded.
-- 5) Run statements in order. If any statement errors, STOP; do not blindly continue.
--
-- This script creates the missing inventory, cashflow and public rate-limit objects,
-- and adds the columns confirmed missing in the supplied database snapshot.

-- SOURCE: migrations/0004_analytics_inventory.sql
-- Analytics, inventory, FIFO batches, product recipes and cost snapshots.
CREATE TABLE IF NOT EXISTS inventory_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  category TEXT NOT NULL DEFAULT 'other',
  unit TEXT NOT NULL DEFAULT 'шт',
  min_stock REAL NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS inventory_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL REFERENCES inventory_items(id),
  qty_received REAL NOT NULL CHECK (qty_received > 0),
  qty_remaining REAL NOT NULL CHECK (qty_remaining >= 0),
  unit_cost INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  supplier TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  received_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL REFERENCES inventory_items(id),
  batch_id INTEGER REFERENCES inventory_batches(id),
  movement_type TEXT NOT NULL CHECK (movement_type IN ('receipt','consumption','writeoff','return','adjustment')),
  qty_delta REAL NOT NULL,
  unit_cost INTEGER NOT NULL DEFAULT 0,
  order_id INTEGER REFERENCES orders(id),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS inventory_recipes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name TEXT NOT NULL COLLATE NOCASE,
  item_id INTEGER NOT NULL REFERENCES inventory_items(id),
  quantity_per_item REAL NOT NULL CHECK (quantity_per_item > 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(product_name, item_id)
);

CREATE TABLE IF NOT EXISTS inventory_order_deductions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id),
  deduction_status TEXT NOT NULL DEFAULT 'deducted' CHECK (deduction_status IN ('deducted','returned','partial')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_item_costs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_item_id INTEGER NOT NULL REFERENCES order_items(id),
  inventory_item_id INTEGER NOT NULL REFERENCES inventory_items(id),
  quantity REAL NOT NULL CHECK (quantity >= 0),
  unit_cost INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  total_cost INTEGER NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(order_item_id, inventory_item_id)
);

CREATE TABLE IF NOT EXISTS order_direct_costs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id),
  packaging_cost INTEGER NOT NULL DEFAULT 0 CHECK (packaging_cost >= 0),
  other_cost INTEGER NOT NULL DEFAULT 0 CHECK (other_cost >= 0),
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_inventory_batches_item_fifo ON inventory_batches(item_id, received_at, id);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_item_date ON inventory_movements(item_id, created_at);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_order ON inventory_movements(order_id);
CREATE INDEX IF NOT EXISTS idx_inventory_recipes_product ON inventory_recipes(product_name);

-- Database-level guard: even concurrent requests cannot return more than
-- the quantity consumed from the same batch for the same order.
CREATE TRIGGER IF NOT EXISTS trg_inventory_return_limit
BEFORE INSERT ON inventory_movements
WHEN NEW.movement_type='return' AND NEW.order_id IS NOT NULL AND NEW.batch_id IS NOT NULL
BEGIN
  SELECT CASE WHEN NEW.qty_delta > (
    COALESCE((SELECT SUM(-qty_delta) FROM inventory_movements WHERE order_id=NEW.order_id AND batch_id=NEW.batch_id AND movement_type='consumption'),0)
    - COALESCE((SELECT SUM(qty_delta) FROM inventory_movements WHERE order_id=NEW.order_id AND batch_id=NEW.batch_id AND movement_type='return'),0)
  ) + 0.0000001
  THEN RAISE(ABORT, 'Return quantity exceeds consumed quantity for this order and batch') END;
END;

-- SOURCE: migrations/0005_atomic_inventory_movements.sql
-- Inventory movement writes are the single source of truth for batch balances.
-- A movement and its balance change happen in the same D1 statement/transaction.
CREATE TRIGGER IF NOT EXISTS trg_inventory_consume_guard
BEFORE INSERT ON inventory_movements
WHEN NEW.movement_type IN ('consumption','writeoff')
BEGIN
  SELECT CASE WHEN NEW.qty_delta >= 0 OR NEW.batch_id IS NULL
    THEN RAISE(ABORT, 'Consumption/writeoff must have a batch and negative quantity') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM inventory_batches
    WHERE id=NEW.batch_id AND item_id=NEW.item_id AND qty_remaining >= -NEW.qty_delta
  ) THEN RAISE(ABORT, 'Insufficient batch stock for inventory movement') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_inventory_consume_balance
AFTER INSERT ON inventory_movements
WHEN NEW.movement_type IN ('consumption','writeoff')
BEGIN
  UPDATE inventory_batches
  SET qty_remaining=qty_remaining+NEW.qty_delta
  WHERE id=NEW.batch_id AND item_id=NEW.item_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_inventory_return_balance
AFTER INSERT ON inventory_movements
WHEN NEW.movement_type='return'
BEGIN
  UPDATE inventory_batches
  SET qty_remaining=qty_remaining+NEW.qty_delta
  WHERE id=NEW.batch_id AND item_id=NEW.item_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_inventory_return_batch_guard
BEFORE INSERT ON inventory_movements
WHEN NEW.movement_type='return'
BEGIN
  SELECT CASE WHEN NEW.qty_delta <= 0 OR NEW.batch_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM inventory_batches WHERE id=NEW.batch_id AND item_id=NEW.item_id
  ) THEN RAISE(ABORT, 'Invalid return batch or quantity') END;
END;

-- SOURCE: migrations/0006_custom_comment_items.sql
-- Structure customer free-text flower requests into priced order lines.
ALTER TABLE orders ADD COLUMN comment_parse_status TEXT NOT NULL DEFAULT 'not_applicable' CHECK (comment_parse_status IN ('not_applicable','parsed','manual_review','reviewed'));
ALTER TABLE order_items ADD COLUMN source TEXT NOT NULL DEFAULT 'catalog' CHECK (source IN ('catalog','comment','admin'));
ALTER TABLE order_items ADD COLUMN price_confirmed INTEGER NOT NULL DEFAULT 1 CHECK (price_confirmed IN (0,1));

-- SOURCE: migrations/0007_inventory_movement_audit.sql
-- Audit actor for manually registered inventory operations.
ALTER TABLE inventory_movements ADD COLUMN actor_role TEXT NOT NULL DEFAULT 'system';
ALTER TABLE inventory_movements ADD COLUMN actor_employee_id INTEGER REFERENCES employees(id);
ALTER TABLE inventory_movements ADD COLUMN actor_name TEXT NOT NULL DEFAULT 'Автоматическая операция';

-- SOURCE: migrations/0008_order_event_actor.sql
-- Add structured actor metadata to order event history.
ALTER TABLE order_events ADD COLUMN actor_role TEXT NOT NULL DEFAULT 'system';
ALTER TABLE order_events ADD COLUMN actor_employee_id INTEGER REFERENCES employees(id);
ALTER TABLE order_events ADD COLUMN actor_name TEXT NOT NULL DEFAULT 'Система / старое событие';

-- SOURCE: migrations/0009_cash_transactions.sql
-- Manual cash ledger for actual incoming and outgoing payments.
CREATE TABLE IF NOT EXISTS cash_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_date TEXT NOT NULL CHECK (length(transaction_date)=10),
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('income','expense')),
  category TEXT NOT NULL DEFAULT 'other',
  amount INTEGER NOT NULL CHECK (amount > 0),
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  payment_method TEXT NOT NULL DEFAULT 'other' CHECK (payment_method IN ('cash','card','transfer','other')),
  note TEXT NOT NULL DEFAULT '',
  actor_role TEXT NOT NULL DEFAULT 'owner',
  actor_employee_id INTEGER REFERENCES employees(id),
  actor_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_cash_transactions_date ON cash_transactions(transaction_date, id);
CREATE INDEX IF NOT EXISTS idx_cash_transactions_order ON cash_transactions(order_id);

-- SOURCE: migrations/0010_public_order_rate_limits.sql
-- Privacy-preserving per-IP rate limit for public order submissions.
-- Only a SHA-256 digest of the connecting IP is stored; raw IP addresses are never persisted.
CREATE TABLE IF NOT EXISTS public_order_rate_limits (
  ip_hash TEXT NOT NULL,
  window_minute INTEGER NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count BETWEEN 1 AND 5),
  PRIMARY KEY (ip_hash, window_minute)
);
CREATE INDEX IF NOT EXISTS idx_public_order_rate_limits_window ON public_order_rate_limits(window_minute);

-- END OF ONE-TIME REPAIR.
