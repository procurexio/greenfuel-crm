BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE escalation_event (
 id uuid PRIMARY KEY,
 complaint_id uuid NOT NULL REFERENCES complaint(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 actor_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 previous_id uuid UNIQUE REFERENCES escalation_event(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 version integer NOT NULL CHECK(version>0),
 kind text NOT NULL CHECK(kind IN ('raise','follow','resolve','closure')),
 remarks text NOT NULL CHECK(length(btrim(remarks)) BETWEEN 1 AND 1500),
 recorded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(complaint_id,version)
);
CREATE UNIQUE INDEX escalation_root ON escalation_event(complaint_id) WHERE previous_id IS NULL;
CREATE FUNCTION check_escalation_chain() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE prior text;
BEGIN
 IF NEW.previous_id IS NOT NULL THEN
 SELECT kind INTO STRICT prior FROM public.escalation_event WHERE id=NEW.previous_id AND complaint_id=NEW.complaint_id AND version<NEW.version;
 END IF;
 IF (NEW.kind='raise') <> (prior IS NULL OR prior IN ('resolve','closure')) THEN
 RAISE EXCEPTION 'Invalid escalation transition';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER escalation_chain BEFORE INSERT ON escalation_event FOR EACH ROW EXECUTE FUNCTION check_escalation_chain();
COMMIT;