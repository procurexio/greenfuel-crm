BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE complaint DROP CONSTRAINT intake_verified,
 ADD CONSTRAINT intake_verified CHECK (
 submission_hash IS NULL OR status='NEW' OR
 (customer_id IS NOT NULL AND (
   (identification='Linked' AND unit_id IS NOT NULL) OR
   (reported_serial IS NULL AND unit_id IS NULL AND identification <> 'Linked'
    AND status IN ('ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP'))
 )));
CREATE OR REPLACE FUNCTION restrict_intake_links() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF (NEW.customer_id,NEW.unit_id,NEW.reported_serial,NEW.catalog_request) IS NOT DISTINCT FROM
    (OLD.customer_id,OLD.unit_id,OLD.reported_serial,OLD.catalog_request) THEN RETURN NEW; END IF;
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