from pathlib import Path
import sqlite3
import unittest


ROOT = Path(__file__).resolve().parents[1]


class D1SchemaTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.executescript("""
            CREATE TABLE orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                public_id TEXT NOT NULL UNIQUE,
                customer_name TEXT NOT NULL DEFAULT '',
                customer_phone TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'new',
                total_amount INTEGER NOT NULL DEFAULT 0,
                delivery_date TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE order_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL REFERENCES orders(id),
                product_name TEXT NOT NULL,
                quantity REAL NOT NULL DEFAULT 1,
                unit_price INTEGER NOT NULL DEFAULT 0,
                line_total INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE order_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL REFERENCES orders(id),
                event_type TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE employees (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL DEFAULT ''
            );
        """)
        for migration in (
            "0002_add_order_description.sql",
            "0003_add_recipient_phone.sql",
            "0004_analytics_inventory.sql",
            "0005_atomic_inventory_movements.sql",
            "0006_custom_comment_items.sql",
            "0007_inventory_movement_audit.sql",
            "0008_order_event_actor.sql",
            "0009_cash_transactions.sql",
            "0010_public_order_rate_limits.sql",
            "0011_admin_login_rate_limits.sql",
        ):
            self.db.executescript((ROOT / "migrations" / migration).read_text(encoding="utf-8"))
        self.db.execute("INSERT INTO orders(public_id) VALUES('BK-TEST0001')")
        self.db.execute("INSERT INTO employees(name) VALUES('Тестовый сотрудник')")
        self.db.execute("INSERT INTO order_items(order_id,product_name,quantity) VALUES(1,'Роза красная',25)")
        self.db.execute("INSERT INTO inventory_items(name,category,unit) VALUES('Роза красная','flowers','стебель')")
        self.db.execute(
            "INSERT INTO inventory_batches(item_id,qty_received,qty_remaining,unit_cost,supplier) "
            "VALUES(1,10,10,100,'Тестовый поставщик')"
        )
        self.db.execute(
            "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost) "
            "VALUES(1,1,'receipt',10,100)"
        )
        # Commit fixture data so each rollback test only rolls back its own
        # simulated inventory batch, not the shared setUp records.
        self.db.commit()

    def tearDown(self):
        self.db.close()

    def test_fifo_balance_triggers_and_return_limit(self):
        self.db.execute(
            "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost,order_id) "
            "VALUES(1,1,'consumption',-3,100,1)"
        )
        self.db.execute(
            "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost,order_id) "
            "VALUES(1,1,'return',2,100,1)"
        )
        remaining = self.db.execute(
            "SELECT qty_remaining FROM inventory_batches WHERE id=1"
        ).fetchone()[0]
        self.assertEqual(remaining, 9)

        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost,order_id) "
                "VALUES(1,1,'return',2,100,1)"
            )

        self.db.execute(
            "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost) "
            "VALUES(1,1,'writeoff',-1,100)"
        )
        remaining = self.db.execute(
            "SELECT qty_remaining FROM inventory_batches WHERE id=1"
        ).fetchone()[0]
        ledger_balance = self.db.execute(
            "SELECT SUM(qty_delta) FROM inventory_movements WHERE batch_id=1"
        ).fetchone()[0]
        self.assertEqual(remaining, 8)
        self.assertEqual(ledger_balance, 8)

    def test_order_deduction_is_unique_and_failed_batch_rolls_back_stock(self):
        self.db.execute(
            "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost,order_id) "
            "VALUES(1,1,'consumption',-2,100,1)"
        )
        self.db.execute(
            "INSERT INTO inventory_order_deductions(order_id,deduction_status) VALUES(1,'deducted')"
        )
        self.db.commit()
        with self.assertRaises(sqlite3.IntegrityError):
            with self.db:
                self.db.execute(
                    "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost,order_id) "
                    "VALUES(1,1,'consumption',-1,100,1)"
                )
                self.db.execute(
                    "INSERT INTO inventory_order_deductions(order_id,deduction_status) VALUES(1,'deducted')"
                )
        remaining = self.db.execute(
            "SELECT qty_remaining FROM inventory_batches WHERE id=1"
        ).fetchone()[0]
        consumed = self.db.execute(
            "SELECT SUM(-qty_delta) FROM inventory_movements WHERE order_id=1 AND movement_type='consumption'"
        ).fetchone()[0]
        self.assertEqual(remaining, 8)
        self.assertEqual(consumed, 2)

    def test_insufficient_or_unlinked_consumption_is_rejected(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta) "
                "VALUES(1,1,'consumption',-11)"
            )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO inventory_movements(item_id,movement_type,qty_delta) "
                "VALUES(1,'consumption',-1)"
            )

    def test_return_must_be_positive_and_match_item_batch(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta) "
                "VALUES(1,1,'return',-1)"
            )
        self.db.execute("INSERT INTO inventory_items(name,category,unit) VALUES('Лилия','flowers','стебель')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta) "
                "VALUES(2,1,'return',1)"
            )

    def test_custom_item_and_actor_migrations(self):
        item = self.db.execute(
            "SELECT source,price_confirmed FROM order_items WHERE id=1"
        ).fetchone()
        self.assertEqual(item, ("catalog", 1))
        movement = self.db.execute(
            "SELECT actor_role,actor_name FROM inventory_movements WHERE movement_type='receipt'"
        ).fetchone()
        self.assertEqual(movement, ("system", "Автоматическая операция"))
        event_columns = {
            row[1] for row in self.db.execute("PRAGMA table_info(order_events)")
        }
        self.assertTrue({"actor_role", "actor_employee_id", "actor_name"}.issubset(event_columns))

    def test_public_order_rate_limit_storage(self):
        digest = "a" * 64
        self.db.execute("INSERT INTO public_order_rate_limits(ip_hash,window_minute,request_count) VALUES(?,?,1)", (digest, 123))
        self.db.execute("UPDATE public_order_rate_limits SET request_count=request_count+1 WHERE ip_hash=? AND window_minute=? AND request_count<5", (digest, 123))
        count = self.db.execute("SELECT request_count FROM public_order_rate_limits WHERE ip_hash=? AND window_minute=?", (digest, 123)).fetchone()[0]
        self.assertEqual(count, 2)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO public_order_rate_limits(ip_hash,window_minute,request_count) VALUES(?,?,6)", ("b" * 64, 123))


    def test_admin_login_rate_limit_storage(self):
        digest = "c" * 64
        for attempt in range(5):
            self.db.execute(
                "INSERT INTO admin_login_rate_limits(ip_hash,window_15m,request_count) VALUES(?,?,1) "
                "ON CONFLICT(ip_hash,window_15m) DO UPDATE SET request_count=request_count+1 "
                "WHERE request_count<5",
                (digest, 900),
            )
        count = self.db.execute(
            "SELECT request_count FROM admin_login_rate_limits WHERE ip_hash=? AND window_15m=?",
            (digest, 900),
        ).fetchone()[0]
        self.assertEqual(count, 5)
        self.db.execute(
            "INSERT INTO admin_login_rate_limits(ip_hash,window_15m,request_count) VALUES(?,?,1) "
            "ON CONFLICT(ip_hash,window_15m) DO UPDATE SET request_count=request_count+1 "
            "WHERE request_count<5",
            (digest, 900),
        )
        count_after_limit = self.db.execute(
            "SELECT request_count FROM admin_login_rate_limits WHERE ip_hash=? AND window_15m=?",
            (digest, 900),
        ).fetchone()[0]
        self.assertEqual(count_after_limit, 5)

    def test_cash_transactions_constraints(self):
        self.db.execute(
            "INSERT INTO cash_transactions(transaction_date,transaction_type,category,amount,order_id,payment_method,actor_name) "
            "VALUES('2026-12-07','income','Оплата заказа',2500,1,'card','Владелец')"
        )
        count = self.db.execute("SELECT COUNT(*) FROM cash_transactions").fetchone()[0]
        self.assertEqual(count, 1)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO cash_transactions(transaction_date,transaction_type,amount) "
                "VALUES('2026-12-07','refund',100)"
            )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO cash_transactions(transaction_date,transaction_type,amount) "
                "VALUES('2026-12-07','expense',0)"
            )


    def test_multi_item_inventory_batch_rolls_back_every_prior_deduction(self):
        self.db.execute("INSERT INTO inventory_items(name,category,unit) VALUES('Лилия','flowers','стебель')")
        self.db.execute(
            "INSERT INTO inventory_batches(item_id,qty_received,qty_remaining,unit_cost,supplier) "
            "VALUES(2,1,1,200,'Тестовый поставщик')"
        )
        self.db.execute(
            "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost) "
            "VALUES(2,2,'receipt',1,200)"
        )
        self.db.commit()

        with self.assertRaises(sqlite3.IntegrityError):
            with self.db:
                self.db.execute(
                    "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost,order_id) "
                    "VALUES(1,1,'consumption',-2,100,1)"
                )
                self.db.execute(
                    "INSERT INTO inventory_movements(item_id,batch_id,movement_type,qty_delta,unit_cost,order_id) "
                    "VALUES(2,2,'consumption',-2,200,1)"
                )

        rose_remaining = self.db.execute(
            "SELECT qty_remaining FROM inventory_batches WHERE id=1"
        ).fetchone()[0]
        lily_remaining = self.db.execute(
            "SELECT qty_remaining FROM inventory_batches WHERE id=2"
        ).fetchone()[0]
        order_consumptions = self.db.execute(
            "SELECT COUNT(*) FROM inventory_movements WHERE order_id=1 AND movement_type='consumption'"
        ).fetchone()[0]

        self.assertEqual(rose_remaining, 10)
        self.assertEqual(lily_remaining, 1)
        self.assertEqual(order_consumptions, 0)


if __name__ == "__main__":
    unittest.main()
