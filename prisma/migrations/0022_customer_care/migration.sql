BEGIN;
SET LOCAL lock_timeout='5s';
-- Messages to customers and dealers, who are not employees and so do not fit email_delivery.
-- A row names the event and the address. The text is written when it is sent.
CREATE TABLE customer_message (
 id uuid PRIMARY KEY,
 complaint_id uuid NOT NULL REFERENCES complaint(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 event_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('registered','visit','repair','dispatched','closed','link')),
 audience text NOT NULL CHECK(audience IN ('customer','dealer')),
 address varchar(254) NOT NULL CHECK(address=lower(address) AND address ~ '^[^[:space:],;<>@]+@[^[:space:],;<>@]+[.][a-z]{2,}$'),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','PROCESSING','SENT','SKIPPED','FAILED')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 next_attempt_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 sent_at timestamptz(3),
 last_error text CHECK(last_error IS NULL OR length(last_error)<=32),
 UNIQUE(event_id,kind,address),
 CHECK((status='SENT')=(sent_at IS NOT NULL))
);
CREATE INDEX customer_message_complaint_id_created_at_idx ON customer_message(complaint_id,created_at DESC);
CREATE INDEX customer_message_ready ON customer_message(next_attempt_at,id) WHERE status IN ('PENDING','PROCESSING');

-- One rating per complaint, given once by whoever holds the tracking link.
CREATE TABLE complaint_rating (
 complaint_id uuid PRIMARY KEY REFERENCES complaint(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 score integer NOT NULL CHECK(score BETWEEN 1 AND 5),
 comment text CHECK(length(btrim(comment)) BETWEEN 1 AND 1000),
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX complaint_rating_created_at_idx ON complaint_rating(created_at DESC);

-- The activity log reads newest first, for everyone or for one plant.
CREATE INDEX audit_event_occurred_at_id_idx ON audit_event(occurred_at DESC,id DESC);
CREATE INDEX audit_event_plant_id_occurred_at_id_idx ON audit_event(plant_id,occurred_at DESC,id DESC);
-- The calendar looks visits up by day.
CREATE INDEX field_visit_planned_date_idx ON field_visit(planned_date);
CREATE INDEX field_visit_actual_date_idx ON field_visit(actual_date);
INSERT INTO mail_policy(event_type,enabled) VALUES ('customer.updates',true) ON CONFLICT DO NOTHING;
COMMIT;
