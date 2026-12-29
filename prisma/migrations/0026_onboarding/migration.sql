BEGIN;
SET LOCAL lock_timeout='5s';
-- One row per employee, written by the CRM: the first sign-in in the mobile app, and when the person
-- finished the welcome. One place, so web and app always show the same.
CREATE TABLE onboarding (
 user_id uuid PRIMARY KEY REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 app_at timestamptz(3),
 welcomed_at timestamptz(3)
);
-- Whoever has signed in before already knows the CRM and is not greeted again.
INSERT INTO onboarding(user_id,welcomed_at) SELECT DISTINCT user_id,CURRENT_TIMESTAMP FROM auth_session;
COMMIT;
