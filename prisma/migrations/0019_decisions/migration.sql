BEGIN;
SET LOCAL lock_timeout='5s';
-- One append-only record for every supervisory decision that moves a blocked complaint forward.
CREATE TABLE complaint_decision (
 id uuid PRIMARY KEY,
 complaint_id uuid NOT NULL REFERENCES complaint(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 actor_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 unit_id uuid REFERENCES product_unit(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 version integer NOT NULL CHECK(version>0),
 kind text NOT NULL CHECK(kind IN ('serial.confirm','serial.link','review.repair','review.return','visit.again','delivery.problem')),
 previous_serial text,
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),
 recorded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(complaint_id,version),
 CHECK((kind LIKE 'serial.%')=(unit_id IS NOT NULL))
);
CREATE INDEX complaint_decision_actor_id_idx ON complaint_decision(actor_id);
CREATE INDEX complaint_decision_unit_id_idx ON complaint_decision(unit_id);

-- Cancellations and settlements close a complaint from an earlier stage. Reopening restores that stage.
ALTER TABLE closure_event ADD COLUMN outcome text NOT NULL DEFAULT 'RESOLVED',
 DROP CONSTRAINT closure_event_stage_check;
ALTER TABLE closure_event ADD CONSTRAINT closure_event_outcome_check CHECK(
 (outcome='RESOLVED' AND stage IN ('RESOLVED_SITE','DELIVERED')) OR
 (outcome='CANCELLED' AND stage IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RTP_RECOMMENDED','RTP_APPROVED','PICKUP_PENDING','DROP_OFF_PENDING')) OR
 (outcome='SETTLED' AND stage IN ('REPAIR_REVIEW','DISPATCHED')));

-- A product returned without repair has no passed quality check.
ALTER TABLE challan ALTER COLUMN qc_id DROP NOT NULL;

-- Unverified public submissions may be cancelled as duplicates or invalid requests.
ALTER TABLE complaint DROP CONSTRAINT intake_verified,
 ADD CONSTRAINT intake_verified CHECK (
 submission_hash IS NULL OR status IN ('NEW','CLOSED') OR
 (customer_id IS NOT NULL AND (
   (identification='Linked' AND unit_id IS NOT NULL) OR
   (reported_serial IS NULL AND unit_id IS NULL AND identification <> 'Linked'
    AND status IN ('ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP'))
 )));

CREATE OR REPLACE FUNCTION restrict_intake_links() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF (NEW.customer_id,NEW.unit_id,NEW.reported_serial,NEW.catalog_request) IS NOT DISTINCT FROM
    (OLD.customer_id,OLD.unit_id,OLD.reported_serial,OLD.catalog_request) THEN RETURN NEW; END IF;
 -- A recorded Plant Admin decision for this exact version may set or correct the unit, never the customer.
 IF (NEW.customer_id,NEW.catalog_request) IS NOT DISTINCT FROM (OLD.customer_id,OLD.catalog_request) AND NEW.status=OLD.status
   AND EXISTS (SELECT FROM public.complaint_decision d JOIN public.product_unit u ON u.id=d.unit_id
     WHERE d.complaint_id=OLD.id AND d.version=NEW.version AND d.kind='serial.link' AND d.unit_id=NEW.unit_id
     AND u.plant_id=OLD.plant_id AND u.serial_canonical=NEW.reported_serial)
 THEN RETURN NEW; END IF;
 IF OLD.submission_hash IS NULL OR OLD.unit_id IS NOT NULL OR
    (OLD.customer_id IS NOT NULL AND NEW.customer_id IS DISTINCT FROM OLD.customer_id)
 THEN RAISE EXCEPTION 'Protected complaint links'; END IF;
 IF OLD.status='NEW' THEN RETURN NEW; END IF;
 IF OLD.status='FOLLOW_UP' AND NEW.status=OLD.status AND OLD.reported_serial IS NULL AND
   EXISTS (SELECT FROM public.field_visit v JOIN public.assignment a ON a.id=v.assignment_id
     WHERE a.complaint_id=OLD.id AND v.outcome='FOLLOW_UP' AND v.inspected AND v.observed_serial IS NOT NULL
     AND ((NEW.unit_id IS NULL AND NEW.reported_serial IS NULL AND OLD.catalog_request IS NULL AND NEW.catalog_request IS NOT NULL)
       OR (NEW.catalog_request IS NOT DISTINCT FROM OLD.catalog_request AND EXISTS (
          SELECT FROM public.product_unit u WHERE u.id=NEW.unit_id AND u.plant_id=OLD.plant_id
          AND u.serial_canonical=btrim(v.observed_serial) AND u.serial_canonical=NEW.reported_serial))))
 THEN RETURN NEW; END IF;
 RAISE EXCEPTION 'Protected complaint links';
END $$;
COMMIT;
