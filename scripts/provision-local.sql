\set ON_ERROR_STOP on
SELECT current_user='postgres' AND current_database()='postgres'
 AND inet_server_addr()='127.0.0.1' AND inet_server_port()=5432
 AND lower(replace(current_setting('data_directory'),chr(92),'/'))='c:/program files/postgresql/17/data'
 AND current_setting('listen_addresses')='localhost'
 AND current_setting('password_encryption')='scram-sha-256'
 AND NOT EXISTS (SELECT FROM pg_stat_activity WHERE backend_type='client backend' AND pid<>pg_backend_pid())
 AND NOT EXISTS (SELECT FROM pg_database WHERE NOT datistemplate AND datname<>'postgres')
 AND NOT EXISTS (SELECT FROM pg_roles WHERE rolname LIKE 'greenfuel%')
 AND NOT EXISTS (SELECT FROM pg_file_settings WHERE error IS NOT NULL)
 AND NOT EXISTS (SELECT FROM pg_hba_file_rules WHERE error IS NOT NULL OR auth_method IS DISTINCT FROM 'scram-sha-256' AND auth_method IS DISTINCT FROM 'reject')
 AND (SELECT count(*) FROM pg_hba_file_rules WHERE rule_number BETWEEN 1 AND 6 AND auth_method='scram-sha-256')=6
 AND (SELECT count(*) FROM pg_hba_file_rules WHERE rule_number BETWEEN 7 AND 9 AND auth_method='reject')=3
 AS ready \gset
\if :ready
\echo Local provisioning checks passed
\else
DO $$ BEGIN RAISE EXCEPTION 'Local target, workload, inventory or configuration check failed'; END $$;
\endif
CREATE ROLE greenfuel_dev_owner NOLOGIN;
CREATE ROLE greenfuel_test_owner NOLOGIN;
CREATE ROLE greenfuel_dev_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
CREATE ROLE greenfuel_test_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
CREATE ROLE greenfuel_dev_migrator NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE INHERIT;
CREATE ROLE greenfuel_test_migrator NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE INHERIT;
GRANT greenfuel_dev_owner TO greenfuel_dev_migrator;
GRANT greenfuel_test_owner TO greenfuel_test_migrator;
CREATE DATABASE greenfuel_dev OWNER greenfuel_dev_owner;
CREATE DATABASE greenfuel_test OWNER greenfuel_test_owner;
REVOKE ALL ON DATABASE greenfuel_dev, greenfuel_test FROM PUBLIC;
GRANT CONNECT ON DATABASE greenfuel_dev TO greenfuel_dev_app, greenfuel_dev_migrator;
GRANT CONNECT ON DATABASE greenfuel_test TO greenfuel_test_app, greenfuel_test_migrator;
\connect greenfuel_dev
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO greenfuel_dev_migrator;
\connect greenfuel_test
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO greenfuel_test_migrator;
\connect postgres
BEGIN;
\password greenfuel_dev_app
\password greenfuel_test_app
\password greenfuel_dev_migrator
\password greenfuel_test_migrator
DO $$
BEGIN
  IF (SELECT count(*) FROM pg_authid WHERE rolname IN
    ('greenfuel_dev_app','greenfuel_test_app','greenfuel_dev_migrator','greenfuel_test_migrator')
    AND rolpassword LIKE 'SCRAM-SHA-256$%' AND NOT rolcanlogin
    AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)) <> 4
  THEN RAISE EXCEPTION 'Restricted role or password verification failed';
  END IF;
END $$;
ALTER ROLE greenfuel_dev_app LOGIN;
ALTER ROLE greenfuel_test_app LOGIN;
ALTER ROLE greenfuel_dev_migrator LOGIN;
ALTER ROLE greenfuel_test_migrator LOGIN;
COMMIT;
\echo Local provisioning complete
