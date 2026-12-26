BEGIN;
CREATE TABLE product_unit (
 id uuid PRIMARY KEY,
 serial_display text NOT NULL,
 serial_canonical text COLLATE "C" NOT NULL UNIQUE,
 model_id uuid NOT NULL REFERENCES product_model(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 plant_id uuid NOT NULL REFERENCES plant(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 customer_id uuid REFERENCES customer(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 dealer_id uuid REFERENCES dealer(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 invoice_ref text CHECK (length(invoice_ref)<=128),
 purchase_date date,
 remarks text CHECK (length(remarks)<=1000),
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at timestamptz(3) NOT NULL,
 CONSTRAINT unit_serial_valid CHECK (
  serial_canonical = btrim(serial_display,' ') AND
  serial_canonical ~ '^[ -~]{1,128}$'
 )
);
CREATE INDEX product_unit_plant_id_serial_canonical_idx ON product_unit(plant_id,serial_canonical);
CREATE INDEX product_unit_model_id_idx ON product_unit(model_id);
CREATE INDEX product_unit_customer_id_idx ON product_unit(customer_id);
CREATE INDEX product_unit_dealer_id_idx ON product_unit(dealer_id);
ALTER TABLE audit_event ADD COLUMN unit_id uuid REFERENCES product_unit(id) ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX audit_event_unit_id_occurred_at_idx ON audit_event(unit_id,occurred_at);
COMMIT;
