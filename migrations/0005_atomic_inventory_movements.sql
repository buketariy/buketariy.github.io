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
