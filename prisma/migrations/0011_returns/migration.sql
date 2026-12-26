BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE complaint DROP CONSTRAINT complaint_status_check,
 ADD CONSTRAINT complaint_status_check CHECK(status IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED','RTP_PENDING','RTP_APPROVED','PICKUP_PENDING','DROP_OFF_PENDING','PICKED_UP','RECEIVED','HANDED_OVER'));
ALTER TABLE complaint_status_event DROP CONSTRAINT complaint_status_event_status_check,
 ADD CONSTRAINT complaint_status_event_status_check CHECK(status IN ('NEW','ASSIGNED','VISIT_SCHEDULED','CUSTOMER_UNAVAILABLE','FOLLOW_UP','RESOLVED_SITE','RTP_RECOMMENDED','RTP_PENDING','RTP_APPROVED','PICKUP_PENDING','DROP_OFF_PENDING','PICKED_UP','RECEIVED','HANDED_OVER'));
CREATE TABLE return_event (
 id uuid PRIMARY KEY,
 request_id uuid NOT NULL REFERENCES rtp_request(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 actor_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 employee_id uuid REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 version integer NOT NULL,
 kind text NOT NULL CHECK(kind IN ('plan','failed','pickup','gate','grn','handover')),
 mode text NOT NULL CHECK(mode IN ('pickup','dropoff')),
 recorded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 occurred_at timestamptz(3),
 reference text,
 serial text,
 verification text,
 details jsonb NOT NULL CHECK(jsonb_typeof(details)='object'),
 CHECK((kind IN ('gate','grn','handover'))=(reference IS NOT NULL)),
 CHECK((kind='gate')=(verification IS NOT NULL)),
 CHECK(kind<>'handover' OR employee_id IS NOT NULL),
 CHECK(kind NOT IN ('pickup','failed') OR mode='pickup'),
 CHECK(kind='plan' OR occurred_at IS NOT NULL)
);
CREATE UNIQUE INDEX return_event_request_id_version_key ON return_event(request_id,version);
CREATE UNIQUE INDEX return_once ON return_event(request_id,kind) WHERE kind IN ('pickup','gate','grn','handover');
CREATE UNIQUE INDEX return_event_kind_reference_key ON return_event(kind,reference);
COMMIT;
