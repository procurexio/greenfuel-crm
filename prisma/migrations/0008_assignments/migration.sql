BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE complaint DROP CONSTRAINT complaint_status_check,
 ADD CONSTRAINT complaint_status_check CHECK(status IN ('NEW','ASSIGNED'));
ALTER TABLE complaint_status_event DROP CONSTRAINT complaint_status_event_status_check,
 ADD CONSTRAINT complaint_status_event_status_check CHECK(status IN ('NEW','ASSIGNED'));
CREATE TABLE assignment (
 id uuid PRIMARY KEY,
 complaint_id uuid NOT NULL REFERENCES complaint(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 engineer_id uuid NOT NULL REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 assigned_by uuid NOT NULL REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 assigned_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 ended_at timestamptz(3) CHECK(ended_at >= assigned_at),
 reason text CHECK(length(btrim(reason)) BETWEEN 1 AND 1000)
);
CREATE UNIQUE INDEX assignment_one_current ON assignment(complaint_id) WHERE ended_at IS NULL;
CREATE INDEX assignment_complaint_id_assigned_at_idx ON assignment(complaint_id,assigned_at);
CREATE INDEX assignment_engineer_id_ended_at_assigned_at_idx ON assignment(engineer_id,ended_at,assigned_at);
COMMIT;
