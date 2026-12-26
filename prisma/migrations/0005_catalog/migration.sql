BEGIN;
CREATE TABLE product_model (
 id uuid PRIMARY KEY,
 code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9][A-Z0-9._/-]{0,63}$'),
 name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 150),
 description text CHECK (length(description) <= 1000),
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at timestamptz(3) NOT NULL
);
CREATE INDEX product_model_name_id_idx ON product_model(name,id);
ALTER TABLE audit_event ADD COLUMN product_model_id uuid REFERENCES product_model(id) ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX audit_event_product_model_id_occurred_at_idx ON audit_event(product_model_id,occurred_at);
COMMIT;
