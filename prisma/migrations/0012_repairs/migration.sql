BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE complaint DROP CONSTRAINT complaint_status_check,
 ADD CONSTRAINT complaint_status_check CHECK(status IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED','RTP_PENDING','RTP_APPROVED','PICKUP_PENDING','DROP_OFF_PENDING','PICKED_UP','RECEIVED','HANDED_OVER','DIAGNOSIS','REPAIR','WAITING_PARTS','QC_PENDING','REWORK','QC_PASSED','READY_DISPATCH','REPAIR_REVIEW'));
ALTER TABLE complaint_status_event DROP CONSTRAINT complaint_status_event_status_check,
 ADD CONSTRAINT complaint_status_event_status_check CHECK(status IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED','RTP_PENDING','RTP_APPROVED','PICKUP_PENDING','DROP_OFF_PENDING','PICKED_UP','RECEIVED','HANDED_OVER','DIAGNOSIS','REPAIR','WAITING_PARTS','QC_PENDING','REWORK','QC_PASSED','READY_DISPATCH','REPAIR_REVIEW'));
CREATE TABLE repair_event (
 id uuid PRIMARY KEY,
 job_id uuid NOT NULL REFERENCES return_event(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 version integer NOT NULL CHECK(version > 0),
 actor_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 performer_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 kind text NOT NULL CHECK(kind IN ('inspect','diagnose','start','work','wait','resume','part','complete','pass','fail','ready','review')),
 actual date NOT NULL,
 recorded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 details jsonb NOT NULL CHECK(jsonb_typeof(details)='object'),
 quantity numeric(18,4),
 completion_id uuid UNIQUE REFERENCES repair_event(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 UNIQUE(job_id,version),
 CHECK ((kind IN ('pass','fail'))=(completion_id IS NOT NULL)),
 CHECK ((kind IN ('wait','part'))=(quantity IS NOT NULL) AND (quantity IS NULL OR (quantity>0 AND quantity<'NaN'::numeric))),
 CHECK (kind <> 'fail' OR coalesce(btrim(details->>'reason'),'') <> '')
);
CREATE INDEX repair_event_actor_id_idx ON repair_event(actor_id);
CREATE INDEX repair_event_performer_id_idx ON repair_event(performer_id);
CREATE FUNCTION check_repair_link() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT EXISTS (SELECT FROM public.return_event WHERE id=NEW.job_id AND kind='handover') THEN
   RAISE EXCEPTION 'Expected BRC handover';
 END IF;
 IF NEW.completion_id IS NOT NULL AND NEW.completion_id IS DISTINCT FROM
   (SELECT id FROM public.repair_event WHERE job_id=NEW.job_id AND kind='complete' AND version=NEW.version-1) THEN
   RAISE EXCEPTION 'Expected preceding completion for this job';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER repair_links BEFORE INSERT ON repair_event FOR EACH ROW EXECUTE FUNCTION check_repair_link();
COMMIT;