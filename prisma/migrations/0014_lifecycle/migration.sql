BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE complaint DROP CONSTRAINT complaint_status_check,
 ADD CONSTRAINT complaint_status_check CHECK(status IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED','RTP_PENDING','RTP_APPROVED','PICKUP_PENDING','DROP_OFF_PENDING','PICKED_UP','RECEIVED','HANDED_OVER','DIAGNOSIS','REPAIR','WAITING_PARTS','QC_PENDING','REWORK','QC_PASSED','READY_DISPATCH','REPAIR_REVIEW','DISPATCHED','DELIVERED','CLOSED'));
ALTER TABLE complaint_status_event DROP CONSTRAINT complaint_status_event_status_check,
 ADD CONSTRAINT complaint_status_event_status_check CHECK(status IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED','RTP_PENDING','RTP_APPROVED','PICKUP_PENDING','DROP_OFF_PENDING','PICKED_UP','RECEIVED','HANDED_OVER','DIAGNOSIS','REPAIR','WAITING_PARTS','QC_PENDING','REWORK','QC_PASSED','READY_DISPATCH','REPAIR_REVIEW','DISPATCHED','DELIVERED','CLOSED'));
CREATE TABLE delivery (
 id uuid PRIMARY KEY,
 dispatch_id uuid UNIQUE NOT NULL REFERENCES dispatch(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 actor_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 delivered date NOT NULL,
 source text NOT NULL CHECK(btrim(source)<>''),
 acknowledgment text NOT NULL, recipient text NOT NULL, remarks text NOT NULL,
 recorded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX delivery_actor_id_idx ON delivery(actor_id);
CREATE TABLE closure_event (
 id uuid PRIMARY KEY,
 complaint_id uuid NOT NULL REFERENCES complaint(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 actor_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 version integer NOT NULL CHECK(version>0),
 stage text NOT NULL CHECK(stage IN ('RESOLVED_SITE','DELIVERED')),
 reopened boolean NOT NULL, reason text NOT NULL CHECK(btrim(reason)<>''), remarks text NOT NULL,
 recorded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 resolved date NOT NULL, days integer, band text,
 CHECK ((reopened AND days IS NULL AND band IS NULL) OR (NOT reopened AND days IS NOT NULL AND days>=0 AND band IS NOT NULL AND band IN ('Green','Yellow','Red','Critical Red'))),
 UNIQUE(complaint_id,version)
);
CREATE INDEX closure_event_actor_id_idx ON closure_event(actor_id);
CREATE INDEX complaint_previous_id_idx ON complaint(previous_id);
COMMIT;