BEGIN;
SET LOCAL lock_timeout='5s';

-- Two roles belong to no plant. Both are created only by the database owner, never by the CRM.
ALTER TABLE membership DROP CONSTRAINT membership_scope, DROP CONSTRAINT grant_source;
ALTER TABLE membership
 ADD CONSTRAINT membership_scope CHECK((role IN ('APPLICATION_ADMIN','DEVELOPER'))=(plant_id IS NULL)),
 ADD CONSTRAINT grant_source CHECK((granted_by IS NOT NULL OR role IN ('APPLICATION_ADMIN','DEVELOPER'))
  AND granted_by IS DISTINCT FROM user_id);
CREATE OR REPLACE FUNCTION restrict_global_grant() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.role IN ('APPLICATION_ADMIN','DEVELOPER') AND NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_class
      WHERE oid = TG_RELID AND pg_get_userbyid(relowner) = current_user
  ) THEN
    RAISE EXCEPTION 'Global provisioning requires the membership owner' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- One person, one role. Where someone holds several, keep the role with open visits, else the newest.
WITH ranked AS (
 SELECT m.id, row_number() OVER (PARTITION BY m.user_id ORDER BY (m.plant_id IS NULL) DESC,
  (SELECT count(*) FROM assignment a JOIN complaint c ON c.id=a.complaint_id
   WHERE m.role='FIELD_ENGINEER' AND a.engineer_id=m.user_id AND a.ended_at IS NULL
    AND c.status<>'CLOSED' AND c.plant_id=m.plant_id) DESC,
  m.granted_at DESC, m.id) AS place
 FROM membership m WHERE m.ended_at IS NULL
), ended AS (
 UPDATE membership m SET ended_at=greatest(clock_timestamp(),m.granted_at),
  ended_by=(SELECT user_id FROM membership WHERE role='APPLICATION_ADMIN' AND ended_at IS NULL)
 FROM ranked r WHERE r.id=m.id AND r.place>1 RETURNING m.user_id,m.plant_id,m.role
)
INSERT INTO audit_event(id,action,subject_id,plant_id)
 SELECT gen_random_uuid(),'employee.end.'||role,user_id,plant_id FROM ended;

-- One email, one person, also after someone has left. Where it is shared, an active employee keeps
-- it before a deactivated one, and a plant employee before the administrator.
WITH ranked AS (
 SELECT u.id, row_number() OVER (PARTITION BY u.email ORDER BY u.active DESC,
  EXISTS(SELECT FROM membership m WHERE m.user_id=u.id AND m.ended_at IS NULL AND m.plant_id IS NULL),
  u.created_at, u.id) AS place
 FROM app_user u WHERE u.email IS NOT NULL
), cleared AS (
 UPDATE app_user u SET email=NULL FROM ranked r WHERE r.id=u.id AND r.place>1 RETURNING u.id
)
INSERT INTO audit_event(id,action,subject_id) SELECT gen_random_uuid(),'employee.email.cleared',id FROM cleared;
SET CONSTRAINTS ALL IMMEDIATE;

DROP INDEX one_plant_grant;
CREATE UNIQUE INDEX one_active_role ON membership(user_id) WHERE ended_at IS NULL;
CREATE UNIQUE INDEX app_user_email_key ON app_user(email);

-- A login ID must not be another person's email either. Both open the same sign-in page.
CREATE FUNCTION guard_sign_in_name() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.app_user u WHERE u.id<>NEW.id
      AND (u.email=NEW.login_key OR u.login_key=NEW.email)) THEN
    RAISE EXCEPTION 'Sign-in name belongs to another person' USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_sign_in_name BEFORE INSERT OR UPDATE OF email,login_key ON app_user
 FOR EACH ROW EXECUTE FUNCTION guard_sign_in_name();

-- How the administrator and developers sign in is changed on the server only.
CREATE FUNCTION protect_global_account() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public AS $$
BEGIN
  IF (NEW.email IS DISTINCT FROM OLD.email OR NEW.login_key<>OLD.login_key OR NEW.active<>OLD.active)
    AND EXISTS (SELECT 1 FROM public.membership m
      WHERE m.user_id=NEW.id AND m.ended_at IS NULL AND m.plant_id IS NULL)
    AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class
      WHERE oid=TG_RELID AND pg_get_userbyid(relowner)=current_user) THEN
    RAISE EXCEPTION 'This account is managed on the server' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_global_account BEFORE UPDATE ON app_user
 FOR EACH ROW EXECUTE FUNCTION protect_global_account();
-- A link sent to a mailbox must not replace the password of an account whose code goes there too.
UPDATE password_link l SET voided_at=greatest(clock_timestamp(),l.created_at)
 WHERE l.used_at IS NULL AND l.voided_at IS NULL AND EXISTS(
  SELECT FROM membership m WHERE m.user_id=l.user_id AND m.ended_at IS NULL AND m.plant_id IS NULL);

-- The second step of signing in. The code itself is never stored: code_digest needs the secret in
-- the browser that asked. credential_digest ends the code when the password changes.
CREATE TABLE sign_in_code (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 challenge_digest text NOT NULL UNIQUE CHECK(challenge_digest ~ '^[a-f0-9]{64}$'),
 code_digest text NOT NULL CHECK(code_digest ~ '^[a-f0-9]{64}$'),
 credential_digest text NOT NULL CHECK(credential_digest ~ '^[a-f0-9]{64}$'),
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 expires_at timestamptz(3) NOT NULL,
 attempts smallint NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 used_at timestamptz(3),
 voided_at timestamptz(3),
 CHECK(expires_at>created_at AND expires_at<=created_at+interval '15 minutes'),
 CHECK(used_at IS NULL OR voided_at IS NULL)
);
CREATE INDEX sign_in_code_user_id_created_at_idx ON sign_in_code(user_id,created_at DESC);

-- What the developer sees. One row per kind of error, with quoted values, numbers and addresses removed.
CREATE TABLE app_error (
 fingerprint text PRIMARY KEY CHECK(fingerprint ~ '^[a-f0-9]{32}$'),
 place text NOT NULL CHECK(length(place) BETWEEN 1 AND 200),
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 100),
 code text CHECK(length(code)<=50),
 message text NOT NULL CHECK(length(message)<=500),
 trace text NOT NULL CHECK(length(trace)<=2000),
 count integer NOT NULL DEFAULT 1 CHECK(count>0),
 first_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 solved_at timestamptz(3)
);
CREATE INDEX app_error_last_at_idx ON app_error(last_at DESC);
COMMIT;
