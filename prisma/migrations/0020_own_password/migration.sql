-- The application role cannot write password_hash. This function is the only path, and it only
-- changes the password of the person whose live session and current verifier the caller holds.
-- The existing revoke_access trigger then ends every session of that person.
BEGIN;
CREATE FUNCTION change_own_password(session_digest text, current_verifier text, new_verifier text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
BEGIN
  IF new_verifier !~ '^scrypt-v1\$[a-f0-9]{32}\$[a-f0-9]{128}$' OR new_verifier = current_verifier THEN
    RETURN false;
  END IF;
  UPDATE public.app_user u SET password_hash = new_verifier
    WHERE u.active AND u.password_hash = current_verifier
      AND u.id = (SELECT s.user_id FROM public.auth_session s
        WHERE s.token_digest = session_digest AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp());
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION change_own_password(text, text, text) FROM PUBLIC;
COMMIT;
