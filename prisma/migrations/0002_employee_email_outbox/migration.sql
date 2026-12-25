BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE app_user ADD COLUMN email varchar(254),
 ADD CONSTRAINT employee_email_format CHECK (email IS NULL OR
 (email=lower(email) AND email ~ '^[^[:space:],;<>@]+@[^[:space:],;<>@]+[.][a-z]{2,}$'));
CREATE TABLE email_delivery (
 id uuid PRIMARY KEY,
 event_type text NOT NULL CHECK (event_type='ENGINEER_ASSIGNED'),
 event_id uuid NOT NULL,
 recipient_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 plant_id uuid NOT NULL REFERENCES plant(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 email_snapshot varchar(254),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','PROCESSING','SENT','FAILED','SKIPPED')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 next_attempt_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 lease_id uuid,
 lease_until timestamptz(3),
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 sent_at timestamptz(3),
 last_error text CHECK(last_error IN ('UNAVAILABLE','TEMPORARY','PERMANENT','EXHAUSTED')),
 provider_id varchar(255),
 CHECK(status='SKIPPED' OR email_snapshot IS NOT NULL),
 CHECK((status='PROCESSING')=(lease_id IS NOT NULL) AND (lease_id IS NULL)=(lease_until IS NULL)),
 CHECK((status='SENT')=(sent_at IS NOT NULL)),
 CHECK(status<>'PENDING' OR attempts<5)
);
CREATE UNIQUE INDEX email_delivery_event_type_event_id_key ON email_delivery(event_type,event_id);
CREATE INDEX email_delivery_recipient_id_idx ON email_delivery(recipient_id);
CREATE INDEX email_delivery_plant_id_idx ON email_delivery(plant_id);
CREATE INDEX delivery_ready ON email_delivery(next_attempt_at,id) WHERE status='PENDING';
CREATE INDEX delivery_expired ON email_delivery(lease_until,id) WHERE status='PROCESSING';
COMMIT;
