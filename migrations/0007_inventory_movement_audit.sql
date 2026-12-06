-- Audit actor for manually registered inventory operations.
ALTER TABLE inventory_movements ADD COLUMN actor_role TEXT NOT NULL DEFAULT 'system';
ALTER TABLE inventory_movements ADD COLUMN actor_employee_id INTEGER REFERENCES employees(id);
ALTER TABLE inventory_movements ADD COLUMN actor_name TEXT NOT NULL DEFAULT 'Автоматическая операция';
