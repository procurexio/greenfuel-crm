BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE mail_policy(event_type text PRIMARY KEY, enabled boolean NOT NULL, changed_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
INSERT INTO mail_policy(event_type,enabled) VALUES ('ENGINEER_ASSIGNED',true);
ALTER TABLE email_delivery DROP CONSTRAINT email_delivery_event_type_check,
 ADD COLUMN complaint_id uuid REFERENCES complaint(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 ADD COLUMN last_attempt_at timestamptz(3),
 ADD CHECK(event_type='ENGINEER_ASSIGNED' OR complaint_id IS NOT NULL);
UPDATE email_delivery d SET complaint_id=a.complaint_id FROM assignment a WHERE d.event_id=a.id AND d.event_type='ENGINEER_ASSIGNED';
CREATE UNIQUE INDEX email_delivery_event_type_event_id_recipient_id_key ON email_delivery(event_type,event_id,recipient_id);
CREATE INDEX email_delivery_complaint_id_created_at_idx ON email_delivery(complaint_id,created_at);
DROP INDEX email_delivery_event_type_event_id_key;
COMMIT;