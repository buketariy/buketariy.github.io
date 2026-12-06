-- Structure customer free-text flower requests into priced order lines.
ALTER TABLE orders ADD COLUMN comment_parse_status TEXT NOT NULL DEFAULT 'not_applicable' CHECK (comment_parse_status IN ('not_applicable','parsed','manual_review','reviewed'));
ALTER TABLE order_items ADD COLUMN source TEXT NOT NULL DEFAULT 'catalog' CHECK (source IN ('catalog','comment','admin'));
ALTER TABLE order_items ADD COLUMN price_confirmed INTEGER NOT NULL DEFAULT 1 CHECK (price_confirmed IN (0,1));
