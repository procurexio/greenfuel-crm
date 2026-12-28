BEGIN;
SET LOCAL lock_timeout='5s';
-- Only new tables. The web application keeps working unchanged with them.

-- One row per command the mobile app sent with an idempotency key. Written in the same transaction
-- as the command, so a repeated submission after a lost answer cannot act twice.
CREATE TABLE api_receipt (
 user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 key uuid NOT NULL,
 request_hash text NOT NULL CHECK(request_hash ~ '^[a-f0-9]{64}$'),
 response jsonb NOT NULL,
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,key)
);

-- A phone that may receive push messages. It belongs to the session that registered it, so ending
-- the session ends the messages.
CREATE TABLE push_device (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 session_id uuid NOT NULL REFERENCES auth_session(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 token text NOT NULL CHECK(length(token) BETWEEN 10 AND 512),
 platform text NOT NULL CHECK(platform IN ('android','ios')),
 name text NOT NULL CHECK(length(name)<=100),
 app_version text NOT NULL CHECK(length(app_version)<=32),
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 seen_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 revoked_at timestamptz(3),
 revoked_reason text CHECK(revoked_reason IN ('logout','removed','replaced','invalid','access')),
 CHECK((revoked_at IS NULL)=(revoked_reason IS NULL))
);
CREATE UNIQUE INDEX push_device_live_token ON push_device(token) WHERE revoked_at IS NULL;
CREATE INDEX push_device_user_id_idx ON push_device(user_id) WHERE revoked_at IS NULL;
CREATE INDEX push_device_session_id_idx ON push_device(session_id);

-- Which events may be pushed. Separate from mail_policy, so approving one channel never opens another.
-- Assignment is the only event GreenFuel has approved for delivery outside the CRM.
CREATE TABLE push_policy (
 event_type text PRIMARY KEY CHECK(length(event_type) BETWEEN 1 AND 64),
 enabled boolean NOT NULL,
 changed_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO push_policy(event_type,enabled) VALUES('ENGINEER_ASSIGNED',true);

-- The push channel of a notice, one row per device. ACCEPTED means the push service took it,
-- HANDED_OVER that Google or Apple took it. Neither proves that a person saw it.
CREATE TABLE push_delivery (
 id uuid PRIMARY KEY,
 notice_id uuid NOT NULL REFERENCES notice(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 device_id uuid NOT NULL REFERENCES push_device(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 status text NOT NULL DEFAULT 'PENDING'
  CHECK(status IN ('PENDING','PROCESSING','ACCEPTED','HANDED_OVER','FAILED','SKIPPED')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 next_attempt_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 lease_id uuid,
 lease_until timestamptz(3),
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 accepted_at timestamptz(3),
 provider_id text CHECK(length(provider_id)<=255),
 last_error text CHECK(length(last_error)<=64),
 UNIQUE(notice_id,device_id),
 CHECK((status='PROCESSING')=(lease_id IS NOT NULL)),
 CHECK((lease_id IS NULL)=(lease_until IS NULL))
);
CREATE INDEX push_delivery_open_idx ON push_delivery(next_attempt_at) WHERE status IN ('PENDING','PROCESSING');
CREATE INDEX push_delivery_receipt_idx ON push_delivery(accepted_at) WHERE status='ACCEPTED';
CREATE INDEX push_delivery_device_id_idx ON push_delivery(device_id);

-- Approved builds of the mobile app. Android builds are files in the private storage folder.
-- iOS builds are installed from the distribution page of Apple or Expo, so only a link is kept.
CREATE TABLE app_release (
 id uuid PRIMARY KEY,
 platform text NOT NULL CHECK(platform IN ('android','ios')),
 version text NOT NULL CHECK(version ~ '^[0-9]{1,4}[.][0-9]{1,4}[.][0-9]{1,4}$'),
 build integer NOT NULL CHECK(build>0),
 minimum_build integer NOT NULL DEFAULT 1 CHECK(minimum_build BETWEEN 1 AND build),
 notes text NOT NULL CHECK(length(btrim(notes)) BETWEEN 1 AND 2000),
 file text CHECK(file ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,99}[.]apk$'),
 url text CHECK(url ~ '^https://' AND length(url)<=1000),
 created_by uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 published_at timestamptz(3),
 withdrawn_at timestamptz(3),
 UNIQUE(platform,build),
 CHECK(CASE platform WHEN 'android' THEN file IS NOT NULL AND url IS NULL ELSE url IS NOT NULL AND file IS NULL END),
 CHECK(withdrawn_at IS NULL OR published_at IS NOT NULL)
);
CREATE INDEX app_release_created_by_idx ON app_release(created_by);

-- A personal link to the installation page. Only the digest is stored, it expires, and a newer link
-- or an administrator ends it.
CREATE TABLE app_invite (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 created_by uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 token_digest text NOT NULL UNIQUE CHECK(token_digest ~ '^[a-f0-9]{64}$'),
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 expires_at timestamptz(3) NOT NULL,
 revoked_at timestamptz(3),
 CHECK(expires_at>created_at AND expires_at<=created_at+interval '14 days')
);
CREATE INDEX app_invite_user_id_idx ON app_invite(user_id,created_at DESC);
CREATE INDEX app_invite_created_by_idx ON app_invite(created_by);
COMMIT;
