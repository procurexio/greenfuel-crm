BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE dealer ADD COLUMN public_enabled boolean NOT NULL DEFAULT false;
CREATE TABLE dealer_token (
 id uuid PRIMARY KEY, dealer_id uuid NOT NULL REFERENCES dealer(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 digest text NOT NULL UNIQUE, issued_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 revoked_at timestamptz(3)
);
CREATE UNIQUE INDEX dealer_one_live ON dealer_token(dealer_id) WHERE revoked_at IS NULL;
CREATE INDEX dealer_token_dealer_id_issued_at_idx ON dealer_token(dealer_id,issued_at);
CREATE TABLE intake_limit (bucket text PRIMARY KEY, window_start timestamptz NOT NULL, attempts integer NOT NULL CHECK(attempts>0));
ALTER TABLE complaint ALTER COLUMN creator_id DROP NOT NULL, ALTER COLUMN customer_id DROP NOT NULL,
 ADD COLUMN submission_hash text, ADD COLUMN catalog_request text,
 ADD CONSTRAINT intake_origin CHECK(
 (submission_hash IS NULL AND creator_id IS NOT NULL AND customer_id IS NOT NULL)
 OR (submission_hash IS NOT NULL AND source='Dealer' AND dealer_id IS NOT NULL AND creator_id IS NULL AND previous_id IS NULL)),
 ADD CONSTRAINT intake_verified CHECK(submission_hash IS NULL OR status='NEW' OR (customer_id IS NOT NULL AND identification='Linked'));
CREATE INDEX complaint_dealer_id_status_idx ON complaint(dealer_id,status);
ALTER TABLE complaint_status_event ALTER COLUMN actor_id DROP NOT NULL;
CREATE FUNCTION check_public_status() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.actor_id IS NULL AND (NEW.status <> 'NEW' OR NOT EXISTS(SELECT FROM public.complaint WHERE id=NEW.complaint_id AND submission_hash IS NOT NULL AND version=1)) THEN RAISE EXCEPTION 'Invalid intake actor'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER public_status BEFORE INSERT ON complaint_status_event FOR EACH ROW EXECUTE FUNCTION check_public_status();
CREATE FUNCTION restrict_intake_links() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF (NEW.customer_id,NEW.unit_id,NEW.reported_serial,NEW.catalog_request) IS DISTINCT FROM (OLD.customer_id,OLD.unit_id,OLD.reported_serial,OLD.catalog_request) AND
 (OLD.submission_hash IS NULL OR OLD.status<>'NEW' OR OLD.unit_id IS NOT NULL OR (OLD.customer_id IS NOT NULL AND NEW.customer_id IS DISTINCT FROM OLD.customer_id)) THEN RAISE EXCEPTION 'Protected complaint links'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER intake_links BEFORE UPDATE ON complaint FOR EACH ROW EXECUTE FUNCTION restrict_intake_links();
COMMIT;