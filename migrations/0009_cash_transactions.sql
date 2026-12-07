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
