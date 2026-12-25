# Local PostgreSQL preparation

**Review instructions only.** The Phase 09 inspection found no PostgreSQL Windows service, standard Program Files psql executable, command on PATH or TCP listener on 5432. This does not rule out a stopped container or custom installation. No server was installed, contacted or modified. Use a dedicated local cluster. Never reuse company infrastructure, business data, production credentials or a production dump.

## Install and isolate

1. Check `Get-Service *postgres*`, `Get-Command psql,pg_isready` and `Get-NetTCPConnection -State Listen -LocalPort 5432`. If absent, use the [PostgreSQL Windows installer](https://www.postgresql.org/download/windows/) with server and CLI tools. A supported PostgreSQL 17 patch is a local proposal. Record the installed version and choose an unused local port.
2. Bind only to loopback, restrict local host authentication to SCRAM passwords, protect the cluster administrator credential and keep the firewall closed to inbound access. Verify the service locally with `pg_isready -h 127.0.0.1 -p 5432`. Verify the intended database and role before any future schema work.
3. On the dedicated local instance, use the cluster administrator interactively. Review the following provisioning example first. Use the psql password prompts for distinct generated passwords. Never place passwords in SQL files or shell history.

```sql
CREATE ROLE greenfuel_dev_owner NOLOGIN;
CREATE ROLE greenfuel_test_owner NOLOGIN;
CREATE ROLE greenfuel_dev_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
CREATE ROLE greenfuel_test_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
CREATE DATABASE greenfuel_dev OWNER greenfuel_dev_owner;
CREATE DATABASE greenfuel_test OWNER greenfuel_test_owner;
REVOKE ALL ON DATABASE greenfuel_dev, greenfuel_test FROM PUBLIC;
GRANT CONNECT ON DATABASE greenfuel_dev TO greenfuel_dev_app;
GRANT CONNECT ON DATABASE greenfuel_test TO greenfuel_test_app;
```

```text
\password greenfuel_dev_app
\password greenfuel_test_app
```

Use separate local administrator-controlled migration identities authorized to assume only the matching owner role. Never grant owner membership to an application login. Restrict pg_hba.conf by database and role, including rejecting the two app roles for other databases. Revoke CREATE on public schema from PUBLIC in each database. See [PostgreSQL privileges](https://www.postgresql.org/docs/current/ddl-priv.html).

## Stop before migration

[0001_employee_access](../prisma/migrations/0001_employee_access/migration.sql) is unapplied. No runtime DSN belongs in Prisma CLI configuration. Do not run migration, reset, push, bootstrap or seed commands until separately approved. Future migration tooling needs a reviewed owner connection. The offline diff configuration uses an inert loopback address only when comparing an empty model to a schema.

After explicit authorization and migration, review the following minimum runtime grants for each database. The example is for greenfuel_dev only. In greenfuel_test substitute greenfuel_test_app throughout. Run as the object owner in the matching database. Never grant schema creation, table ownership, DELETE, TRUNCATE or audit modification to the runtime role.

```sql
GRANT USAGE ON SCHEMA public TO greenfuel_dev_app;
GRANT SELECT ON plant, app_user, membership, auth_session TO greenfuel_dev_app;
GRANT INSERT ON app_user, membership, auth_session, audit_event TO greenfuel_dev_app;
GRANT UPDATE (active) ON app_user TO greenfuel_dev_app;
GRANT UPDATE (revoked_at) ON auth_session TO greenfuel_dev_app;
GRANT SELECT (id) ON audit_event TO greenfuel_dev_app;
```

Verify grants with a restricted connection, including INSERT RETURNING, deactivation triggers and the row lock used during login. Additional access should follow a concrete feature requirement. The application enforces role authorization within the trusted runtime. Privileged database maintenance must be separately controlled.

## Local configuration

Copy .env.example to ignored .env.local only when ready. Uncomment DATABASE_URL for the local web process. Supply TEST_DATABASE_URL only to a test process running with NODE_ENV=test. URL-encode each distinct secret. The connector selects only the corresponding database and role and never falls back from test to development. Unit tests use mocks and browser smoke tests use the unconfigured shell. Leave both values unset for foundation checks.

First administrator bootstrap requires a separate, audited local procedure that creates the active user with a fresh scrypt verifier and the global grant in one transaction. No default account, seed password or public bootstrap endpoint exists. Do not expose employee login beyond loopback.

## Pending database acceptance

On a disposable greenfuel_test database after approval, verify database isolation and restricted grants, clean migration, rollback, duplicate logins, mixed-case rejection, plant FK and grant scope failures, duplicate live grants and a failed last-admin removal. Race administrator transfer against deactivation, sign-in against disablement and logout against privileged writes. Check session expiry, fresh grants, inactive plants, reactivation without token revival, cookie flags, valid and invalid login, transactional audit failure and denied audit edits. Record actual outcomes before enabling real accounts.
