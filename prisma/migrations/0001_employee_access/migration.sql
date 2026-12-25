-- REVIEW ONLY. Generated from empty via Prisma 7.10.1, then extended below.
BEGIN;
-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "role" AS ENUM ('APPLICATION_ADMIN', 'PLANT_ADMIN', 'FIELD_ENGINEER', 'PLANT_TEAM', 'BRC');

-- CreateTable
CREATE TABLE "plant" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL,

    CONSTRAINT "plant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zone" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL,

    CONSTRAINT "zone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "state" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL,

    CONSTRAINT "state_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_user" (
    "id" UUID NOT NULL,
    "login_key" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "password_hash" TEXT NOT NULL,

    CONSTRAINT "app_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_session" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_digest" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "auth_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "role" NOT NULL,
    "plant_id" UUID,
    "granted_by" UUID,
    "granted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_by" UUID,
    "ended_at" TIMESTAMPTZ(3),

    CONSTRAINT "membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "setting" (
    "id" UUID NOT NULL,
    "setting_key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "changed_by" UUID NOT NULL,
    "changed_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_event" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "subject_id" UUID,
    "plant_id" UUID,
    "action" TEXT NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "plant_code_key" ON "plant"("code");

-- CreateIndex
CREATE UNIQUE INDEX "zone_code_key" ON "zone"("code");

-- CreateIndex
CREATE UNIQUE INDEX "state_code_key" ON "state"("code");

-- CreateIndex
CREATE UNIQUE INDEX "app_user_login_key_key" ON "app_user"("login_key");

-- CreateIndex
CREATE UNIQUE INDEX "auth_session_token_digest_key" ON "auth_session"("token_digest");

-- CreateIndex
CREATE INDEX "auth_session_user_id_revoked_at_idx" ON "auth_session"("user_id", "revoked_at");

-- CreateIndex
CREATE INDEX "auth_session_expires_at_idx" ON "auth_session"("expires_at");

-- CreateIndex
CREATE INDEX "membership_user_id_ended_at_idx" ON "membership"("user_id", "ended_at");

-- CreateIndex
CREATE INDEX "membership_plant_id_role_idx" ON "membership"("plant_id", "role");

-- CreateIndex
CREATE UNIQUE INDEX "setting_setting_key_key" ON "setting"("setting_key");

-- CreateIndex
CREATE INDEX "audit_event_actor_id_occurred_at_idx" ON "audit_event"("actor_id", "occurred_at");

-- CreateIndex
CREATE INDEX "audit_event_subject_id_occurred_at_idx" ON "audit_event"("subject_id", "occurred_at");

-- AddForeignKey
ALTER TABLE "auth_session" ADD CONSTRAINT "auth_session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_plant_id_fkey" FOREIGN KEY ("plant_id") REFERENCES "plant"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_granted_by_fkey" FOREIGN KEY ("granted_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_ended_by_fkey" FOREIGN KEY ("ended_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "setting" ADD CONSTRAINT "setting_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "audit_event" ADD CONSTRAINT "audit_event_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "audit_event" ADD CONSTRAINT "audit_event_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "audit_event" ADD CONSTRAINT "audit_event_plant_id_fkey" FOREIGN KEY ("plant_id") REFERENCES "plant"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- PostgreSQL-specific safeguards. Bootstrap must be a separate authorized transaction.
ALTER TABLE app_user
  ADD CONSTRAINT login_key_format CHECK (login_key COLLATE "C" ~ '^[a-z0-9][a-z0-9._@-]{0,127}$'),
  ADD CONSTRAINT employee_name CHECK (btrim(display_name) <> ''),
  ADD CONSTRAINT password_present CHECK (btrim(password_hash) <> '');
ALTER TABLE auth_session
  ADD CONSTRAINT digest_format CHECK (token_digest ~ '^[a-f0-9]{64}$'),
  ADD CONSTRAINT session_lifetime CHECK (expires_at > created_at AND
    (revoked_at IS NULL OR revoked_at >= created_at));
ALTER TABLE membership
  ADD CONSTRAINT membership_scope CHECK ((role = 'APPLICATION_ADMIN') = (plant_id IS NULL)),
  ADD CONSTRAINT membership_end CHECK ((ended_at IS NULL) = (ended_by IS NULL)
    AND (ended_at IS NULL OR ended_at >= granted_at)),
  ADD CONSTRAINT grant_source CHECK ((granted_by IS NOT NULL OR role = 'APPLICATION_ADMIN')
    AND granted_by IS DISTINCT FROM user_id);

CREATE UNIQUE INDEX one_global_grant ON membership(role)
  WHERE role = 'APPLICATION_ADMIN' AND ended_at IS NULL;
CREATE UNIQUE INDEX one_plant_grant ON membership(user_id,plant_id,role)
  WHERE ended_at IS NULL AND plant_id IS NOT NULL;

-- Ordinary employee provisioning needs INSERT, but must never mint global access.
CREATE FUNCTION restrict_global_grant() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.role = 'APPLICATION_ADMIN' AND NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_class
      WHERE oid = TG_RELID AND pg_get_userbyid(relowner) = current_user
  ) THEN
    RAISE EXCEPTION 'Global provisioning requires the membership owner' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_global_grant BEFORE INSERT OR UPDATE ON membership
  FOR EACH ROW EXECUTE FUNCTION restrict_global_grant();

-- Serialize changes even before the first global membership exists.
CREATE FUNCTION lock_access_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(709, 1);
  RETURN NULL;
END;
$$;
CREATE TRIGGER lock_global_grants BEFORE INSERT OR UPDATE OR DELETE ON membership
  FOR EACH STATEMENT EXECUTE FUNCTION lock_access_change();
CREATE TRIGGER lock_account_state BEFORE UPDATE OF active OR DELETE ON app_user
  FOR EACH STATEMENT EXECUTE FUNCTION lock_access_change();

-- Allow ending and replacing a grant in one transaction, but never commit zero.
CREATE FUNCTION check_active_admin() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.membership m JOIN public.app_user u ON u.id = m.user_id
    WHERE m.role = 'APPLICATION_ADMIN' AND m.ended_at IS NULL AND u.active
  ) THEN
    RAISE EXCEPTION 'An active Application Administrator is required' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER preserve_admin_membership
  AFTER INSERT OR UPDATE OR DELETE ON membership
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_active_admin();
CREATE CONSTRAINT TRIGGER preserve_admin_account
  AFTER UPDATE OR DELETE ON app_user
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_active_admin();

-- Disablement also invalidates old tokens if a privileged operator reactivates a user.
CREATE FUNCTION revoke_disabled_sessions() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public AS $$
BEGIN
  UPDATE public.auth_session SET revoked_at = greatest(clock_timestamp(), created_at)
    WHERE user_id = NEW.id AND revoked_at IS NULL;
  RETURN NULL;
END;
$$;
CREATE TRIGGER revoke_access AFTER UPDATE OF active, password_hash ON app_user
  FOR EACH ROW WHEN (NOT NEW.active OR OLD.password_hash IS DISTINCT FROM NEW.password_hash)
  EXECUTE FUNCTION revoke_disabled_sessions();
COMMIT;
