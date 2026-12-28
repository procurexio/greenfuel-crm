BEGIN;
SET LOCAL lock_timeout='5s';
-- One-time links let every employee choose their own password. Only the digest is stored.
CREATE TABLE password_link (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 created_by uuid REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 purpose text NOT NULL CHECK(purpose IN ('invite','reset')),
 token_digest text NOT NULL UNIQUE CHECK(token_digest ~ '^[a-f0-9]{64}$'),
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 expires_at timestamptz(3) NOT NULL,
 used_at timestamptz(3),
 voided_at timestamptz(3),
 CHECK(expires_at > created_at AND expires_at <= created_at + interval '7 days'),
 CHECK(used_at IS NULL OR voided_at IS NULL)
);
CREATE INDEX password_link_user_id_created_at_idx ON password_link(user_id,created_at DESC);
CREATE INDEX password_link_created_by_idx ON password_link(created_by);

-- The application role cannot write password_hash. Holding an unused link is the only other path,
-- and the link is spent in the same step. The revoke_access trigger then ends every session.
CREATE FUNCTION redeem_password_link(link_digest text, new_verifier text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
DECLARE
  owner_id uuid;
BEGIN
  IF new_verifier !~ '^scrypt-v1\$[a-f0-9]{32}\$[a-f0-9]{128}$' THEN RETURN NULL; END IF;
  UPDATE public.password_link l SET used_at = clock_timestamp()
    FROM public.app_user u
    WHERE l.token_digest = link_digest AND l.used_at IS NULL AND l.voided_at IS NULL
      AND l.expires_at > clock_timestamp() AND u.id = l.user_id AND u.active
    RETURNING l.user_id INTO owner_id;
  IF owner_id IS NULL THEN RETURN NULL; END IF;
  UPDATE public.app_user SET password_hash = new_verifier WHERE id = owner_id;
  RETURN owner_id;
END;
$$;
REVOKE ALL ON FUNCTION redeem_password_link(text, text) FROM PUBLIC;

-- What the bell shows. One row per person and event. Content is read from the case at display time.
CREATE TABLE notice (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 complaint_id uuid NOT NULL REFERENCES complaint(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 event_type text NOT NULL CHECK(length(event_type) BETWEEN 1 AND 64),
 event_id uuid NOT NULL,
 created_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 read_at timestamptz(3),
 UNIQUE(user_id,event_type,event_id)
);
CREATE INDEX notice_user_id_created_at_idx ON notice(user_id,created_at DESC);
CREATE INDEX notice_complaint_id_idx ON notice(complaint_id);

-- Notes and photos are permanent evidence. The application role receives SELECT and INSERT only.
CREATE TABLE case_note (
 id uuid PRIMARY KEY,
 complaint_id uuid NOT NULL REFERENCES complaint(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 author_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 body text NOT NULL CHECK(length(btrim(body)) BETWEEN 1 AND 2000),
 recorded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX case_note_complaint_id_recorded_at_idx ON case_note(complaint_id,recorded_at);
CREATE INDEX case_note_author_id_idx ON case_note(author_id);
-- The picture is a file in the storage folder. The digest shows if that file was ever changed.
CREATE TABLE case_photo (
 id uuid PRIMARY KEY,
 complaint_id uuid NOT NULL REFERENCES complaint(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 author_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 kind text NOT NULL CHECK(kind IN ('fault','serial','arrival','repair','other')),
 sequence integer NOT NULL CHECK(sequence BETWEEN 1 AND 999),
 file text NOT NULL UNIQUE CHECK(file ~ '^cases/[0-9]{4}/[A-Za-z0-9-]{1,64}/[0-9]{3}-[a-z]+[.]jpg$'),
 size integer NOT NULL CHECK(size BETWEEN 100 AND 1000000),
 sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 recorded_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(complaint_id,sequence)
);
CREATE INDEX case_photo_author_id_idx ON case_photo(author_id);
COMMIT;
