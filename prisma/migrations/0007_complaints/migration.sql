BEGIN;
CREATE TABLE complaint (
 id uuid PRIMARY KEY,
 reference text NOT NULL UNIQUE,
 request_id uuid NOT NULL UNIQUE,
 registered_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 complaint_date date NOT NULL,
 source text NOT NULL CHECK(source IN ('Call','WhatsApp','Email','Dealer')),
 status text NOT NULL CHECK(status='NEW'),
 identification text NOT NULL,
 customer_name text NOT NULL,
 dealer_code text,
 reported_serial text,
 reported_model text NOT NULL,
 original jsonb NOT NULL CHECK(jsonb_typeof(original)='object'),
 details jsonb NOT NULL CHECK(jsonb_typeof(details)='object'),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 plant_id uuid NOT NULL REFERENCES plant(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 customer_id uuid NOT NULL REFERENCES customer(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 dealer_id uuid REFERENCES dealer(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 unit_id uuid REFERENCES product_unit(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 model_id uuid REFERENCES product_model(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 creator_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 previous_id uuid REFERENCES complaint(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 CHECK(previous_id <> id),
 CHECK(source <> 'Dealer' OR dealer_id IS NOT NULL),
 CHECK((identification='Linked' AND unit_id IS NOT NULL AND model_id IS NOT NULL AND reported_serial IS NOT NULL)
 OR (identification='Pending model' AND model_id IS NULL AND unit_id IS NULL)
 OR (identification='Pending serial' AND model_id IS NOT NULL AND unit_id IS NULL AND reported_serial IS NULL)
 OR (identification='Pending verification' AND model_id IS NOT NULL AND unit_id IS NULL AND reported_serial IS NOT NULL))
);
CREATE TABLE complaint_status_event (
 id uuid PRIMARY KEY,
 complaint_id uuid NOT NULL REFERENCES complaint(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 actor_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 status text NOT NULL CHECK(status='NEW'),
 occurred_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE audit_event ADD COLUMN complaint_id uuid REFERENCES complaint(id) ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX audit_event_complaint_id_occurred_at_idx ON audit_event(complaint_id,occurred_at);
CREATE INDEX complaint_status_event_complaint_id_occurred_at_idx ON complaint_status_event(complaint_id,occurred_at);
CREATE INDEX complaint_plant_id_registered_at_idx ON complaint(plant_id,registered_at);
CREATE INDEX complaint_unit_id_idx ON complaint(unit_id);
CREATE INDEX complaint_customer_id_idx ON complaint(customer_id);
CREATE INDEX complaint_identification_idx ON complaint(identification);
COMMIT;
