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
