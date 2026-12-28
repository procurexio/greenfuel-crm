\set ON_ERROR_STOP on
-- Fresh cluster setup only. Operator must supply an independently recorded cluster ID.
SELECT current_database()='postgres' AND session_user='postgres'
 AND system_identifier::text=:'cluster' AND inet_server_addr()='127.0.0.1'
 AND inet_server_port()=5432 AND current_setting('password_encryption')='scram-sha-256'
 AND EXISTS(SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl)
 AND NOT EXISTS(SELECT FROM pg_database WHERE datname LIKE 'greenfuel%')
 AND NOT EXISTS(SELECT FROM pg_roles WHERE rolname LIKE 'greenfuel%') AS ready FROM pg_control_system() \gset
\if :ready
\else
  \echo Target or isolation check failed
  SELECT 1/0;
\endif
\prompt 'Type CREATE-greenfuel_prod to confirm authorized creation: ' answer
SELECT :'answer'='CREATE-greenfuel_prod' AS approved \gset
\if :approved
BEGIN;
CREATE ROLE greenfuel_prod_owner NOLOGIN;
CREATE ROLE greenfuel_prod_migrator NOLOGIN;
CREATE ROLE greenfuel_prod_app NOLOGIN;
\password greenfuel_prod_migrator
\password greenfuel_prod_app
COMMIT;
CREATE DATABASE greenfuel_prod OWNER greenfuel_prod_owner TEMPLATE template0 ENCODING 'UTF8';
REVOKE ALL ON DATABASE greenfuel_prod FROM PUBLIC;
GRANT CONNECT ON DATABASE greenfuel_prod TO greenfuel_prod_migrator,greenfuel_prod_app;
\connect greenfuel_prod
BEGIN;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE,CREATE ON SCHEMA public TO greenfuel_prod_migrator;
GRANT USAGE ON SCHEMA public TO greenfuel_prod_app;
ALTER ROLE greenfuel_prod_migrator LOGIN;
ALTER ROLE greenfuel_prod_app LOGIN;
COMMIT;
\else
 SELECT 1/0;
\endif
