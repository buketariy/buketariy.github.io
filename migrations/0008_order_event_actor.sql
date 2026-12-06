-- Add structured actor metadata to order event history.
ALTER TABLE order_events ADD COLUMN actor_role TEXT NOT NULL DEFAULT 'system';
ALTER TABLE order_events ADD COLUMN actor_employee_id INTEGER REFERENCES employees(id);
ALTER TABLE order_events ADD COLUMN actor_name TEXT NOT NULL DEFAULT 'Система / старое событие';
