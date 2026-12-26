BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE complaint DROP CONSTRAINT complaint_status_check,
 ADD CONSTRAINT complaint_status_check CHECK(status IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED'));
ALTER TABLE complaint_status_event DROP CONSTRAINT complaint_status_event_status_check,
 ADD CONSTRAINT complaint_status_event_status_check CHECK(status IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED'));
CREATE TABLE field_visit (
 id uuid PRIMARY KEY,
 assignment_id uuid NOT NULL REFERENCES assignment(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 version integer NOT NULL CHECK(version>0),
 kind text NOT NULL CHECK(kind IN ('schedule','reschedule','report')),
 recorded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 planned_date date NOT NULL,
 planned_time text CHECK(planned_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
 reason text,
 actual_date date,
 available boolean,
 inspected boolean,
 observed_serial text,
 verification text,
 condition text,
 problem text,
 findings text,
 repair text,
 resolution text,
 outcome text CHECK(outcome IN ('CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED')),
 follow_up date,
 remarks text,
 CHECK(kind <> 'reschedule' OR nullif(btrim(reason),'') IS NOT NULL),
 CHECK((kind='report')=(actual_date IS NOT NULL) AND (kind='report')=(outcome IS NOT NULL)),
 CHECK(kind<>'report' OR (available IS NOT NULL AND inspected IS NOT NULL AND available=(outcome<>'CUSTOMER_UNAVAILABLE') AND (available OR (NOT inspected AND remarks IS NOT NULL)) AND (inspected OR observed_serial IS NULL))),
 CHECK(outcome<>'FOLLOW_UP' OR (reason IS NOT NULL AND follow_up>actual_date AND follow_up IS NOT NULL)),
 CHECK(outcome<>'RESOLVED_SITE' OR (inspected AND repair IS NOT NULL AND resolution IS NOT NULL)),
 CHECK(outcome<>'RTP_RECOMMENDED' OR reason IS NOT NULL)
);
CREATE UNIQUE INDEX field_visit_assignment_id_version_key ON field_visit(assignment_id,version);
CREATE INDEX field_visit_verification_idx ON field_visit(verification);
COMMIT;
