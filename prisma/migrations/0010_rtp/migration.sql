BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE complaint DROP CONSTRAINT complaint_status_check,
 ADD CONSTRAINT complaint_status_check CHECK(status IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED','RTP_PENDING','RTP_APPROVED'));
ALTER TABLE complaint_status_event DROP CONSTRAINT complaint_status_event_status_check,
 ADD CONSTRAINT complaint_status_event_status_check CHECK(status IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED','RTP_PENDING','RTP_APPROVED'));
CREATE TABLE rtp_request (
 id uuid PRIMARY KEY,
 complaint_id uuid NOT NULL REFERENCES complaint(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 visit_id uuid NOT NULL UNIQUE REFERENCES field_visit(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 requested_by uuid NOT NULL REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 requested_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),
 remarks text,
 status text NOT NULL DEFAULT 'PENDING',
 decided_by uuid REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 decided_at timestamptz(3),
 decision_notes text,
 CHECK(decided_by <> requested_by AND decided_at >= requested_at),
 CHECK((status='PENDING' AND decided_by IS NULL AND decided_at IS NULL AND decision_notes IS NULL)
 OR (status IN ('APPROVED','REJECTED') AND decided_by IS NOT NULL AND decided_at IS NOT NULL
 AND (status='APPROVED' OR nullif(btrim(decision_notes),'') IS NOT NULL)))
);
CREATE UNIQUE INDEX rtp_one_pending ON rtp_request(complaint_id) WHERE status='PENDING';
CREATE INDEX rtp_request_complaint_id_requested_at_idx ON rtp_request(complaint_id,requested_at);
CREATE INDEX rtp_request_status_requested_at_idx ON rtp_request(status,requested_at);
CREATE FUNCTION guard_rtp_decision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.status <> 'PENDING' OR NEW.status = 'PENDING' THEN
  RAISE EXCEPTION 'Invalid RTP decision';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER rtp_decision_once BEFORE UPDATE ON rtp_request FOR EACH ROW EXECUTE FUNCTION guard_rtp_decision();
COMMIT;
