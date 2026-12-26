BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE complaint DROP CONSTRAINT complaint_status_check,
 ADD CONSTRAINT complaint_status_check CHECK(status IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED','RTP_PENDING','RTP_APPROVED','PICKUP_PENDING','DROP_OFF_PENDING','PICKED_UP','RECEIVED','HANDED_OVER','DIAGNOSIS','REPAIR','WAITING_PARTS','QC_PENDING','REWORK','QC_PASSED','READY_DISPATCH','REPAIR_REVIEW','DISPATCHED'));
ALTER TABLE complaint_status_event DROP CONSTRAINT complaint_status_event_status_check,
 ADD CONSTRAINT complaint_status_event_status_check CHECK(status IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED','RTP_PENDING','RTP_APPROVED','PICKUP_PENDING','DROP_OFF_PENDING','PICKED_UP','RECEIVED','HANDED_OVER','DIAGNOSIS','REPAIR','WAITING_PARTS','QC_PENDING','REWORK','QC_PASSED','READY_DISPATCH','REPAIR_REVIEW','DISPATCHED'));
CREATE TABLE challan (
 id uuid PRIMARY KEY, recorded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, remarks text NOT NULL,
 actor_id uuid NOT NULL  REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 request_id uuid NOT NULL UNIQUE REFERENCES rtp_request(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 unit_id uuid NOT NULL  REFERENCES product_unit(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 plant_id uuid NOT NULL  REFERENCES plant(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 qc_id uuid NOT NULL UNIQUE REFERENCES repair_event(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 number text COLLATE "C" NOT NULL CHECK(number=btrim(number) AND number<>''), issued date NOT NULL,
 destination jsonb NOT NULL CHECK(jsonb_typeof(destination)='object' AND destination ?& ARRAY['recipient','phone','address','city','state','postalCode']),
 reason text NOT NULL, serial text NOT NULL, model text NOT NULL, plant_name text NOT NULL,
 UNIQUE(plant_id,number)
);
CREATE INDEX challan_unit_id_idx ON challan(unit_id);
CREATE INDEX challan_actor_id_idx ON challan(actor_id);
CREATE TABLE dispatch_plan (
 id uuid PRIMARY KEY, recorded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, remarks text NOT NULL,
 actor_id uuid NOT NULL  REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 challan_id uuid NOT NULL UNIQUE REFERENCES challan(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 proposed date NOT NULL, packaging text NOT NULL, accessories text NOT NULL,
 courier text NOT NULL CHECK(btrim(courier)<>''), tracking text NOT NULL CHECK(btrim(tracking)<>''),
 booking text NOT NULL, contact text NOT NULL, url text NOT NULL, expected date CHECK(expected>=proposed)
);
CREATE INDEX dispatch_plan_tracking_idx ON dispatch_plan(tracking);
CREATE INDEX dispatch_plan_actor_id_idx ON dispatch_plan(actor_id);
CREATE TABLE dispatch (
 id uuid PRIMARY KEY, recorded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, remarks text NOT NULL,
 actor_id uuid NOT NULL  REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 plan_id uuid NOT NULL UNIQUE REFERENCES dispatch_plan(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 dispatched_at timestamptz(3) NOT NULL
);
CREATE INDEX dispatch_dispatched_at_idx ON dispatch(dispatched_at);
CREATE INDEX dispatch_actor_id_idx ON dispatch(actor_id);
COMMIT;