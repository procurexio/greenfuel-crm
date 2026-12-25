# Local PostgreSQL preparation

**Review instructions only.** The Phase 09B inspection found no PostgreSQL Windows service, standard Program Files psql executable, command on PATH or TCP listener on 5432. This does not rule out a stopped container or custom installation. No server was installed, contacted or modified. Use a dedicated local cluster. Never reuse company infrastructure, business data, production credentials or a production dump.

## Install and isolate

1. Check `Get-Service *postgres*`, `Get-Command psql,pg_isready` and `Get-NetTCPConnection -State Listen -LocalPort 5432`. If absent, use the [PostgreSQL Windows installer](https://www.postgresql.org/download/windows/) with server and CLI tools. Use the EDB graphical installer linked there and a current [supported PostgreSQL 17 patch](https://www.postgresql.org/support/versioning/) for x64 Windows. Select PostgreSQL Server and Command Line Tools. pgAdmin is optional. Skip Stack Builder. Choose a protected data directory, set a unique administrator password interactively and record the service name. Add the installation bin directory to the current shell PATH if necessary. Record the installed version and choose an unused local port.
2. Bind only to loopback, restrict local host authentication to SCRAM passwords, protect the cluster administrator credential and keep the firewall closed to inbound access. Verify the service locally with `pg_isready -h 127.0.0.1 -p 5432`. Verify the intended database and role before any future schema work.
3. On the dedicated local instance, use the cluster administrator interactively. Review the following provisioning example first. Use the psql password prompts for distinct generated passwords. Never place passwords in SQL files or shell history.

```sql
CREATE ROLE greenfuel_dev_owner NOLOGIN;
CREATE ROLE greenfuel_test_owner NOLOGIN;
CREATE ROLE greenfuel_dev_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
CREATE ROLE greenfuel_test_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
CREATE ROLE greenfuel_dev_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE INHERIT;
CREATE ROLE greenfuel_test_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE INHERIT;
GRANT greenfuel_dev_owner TO greenfuel_dev_migrator;
GRANT greenfuel_test_owner TO greenfuel_test_migrator;
CREATE DATABASE greenfuel_dev OWNER greenfuel_dev_owner;
CREATE DATABASE greenfuel_test OWNER greenfuel_test_owner;
REVOKE ALL ON DATABASE greenfuel_dev, greenfuel_test FROM PUBLIC;
GRANT CONNECT ON DATABASE greenfuel_dev TO greenfuel_dev_app, greenfuel_dev_migrator;
GRANT CONNECT ON DATABASE greenfuel_test TO greenfuel_test_app, greenfuel_test_migrator;
```

```text
\password greenfuel_dev_app
\password greenfuel_test_app
\password greenfuel_dev_migrator
\password greenfuel_test_migrator
```

Connect separately to each new database as the local DBA. Run `REVOKE CREATE ON SCHEMA public FROM PUBLIC` and grant USAGE, CREATE on that schema to its own migrator only, in addition to the owner. Migrators create and own the migrated objects. Restrict all four logins to their own database using loopback pg_hba.conf entries before broader rules and SCRAM authentication. Verify both cross-database connections are denied. Never grant owner membership to an application login. Restrict pg_hba.conf by database and role, including rejecting the two app roles for other databases. Revoke CREATE on public schema from PUBLIC in each database. See [PostgreSQL privileges](https://www.postgresql.org/docs/current/ddl-priv.html).

## Stop before migration

[0001_employee_access](../prisma/migrations/0001_employee_access/migration.sql) is unapplied. No runtime DSN belongs in Prisma CLI configuration. Do not run migration, reset, push, bootstrap or seed commands until separately approved. The default CLI configuration has no live target. The separate prisma.local.config.ts accepts explicit local migrate deploy only. Use separate shells without transcripts or credentials in command arguments.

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

## Approval sequence

Keep actual URLs outside Git. Supply LOCAL_MIGRATION_URL from a private process secret store as a PostgreSQL URI using the matching migrator, a URL-encoded password, IPv4 loopback 127.0.0.1, the chosen port and the exact database name. Never load it in the website. No production or development URL belongs in the test shell.

1. **After test migration approval only**, set CRM_ENV=test, LOCAL_MIGRATION_URL for greenfuel_test_migrator and CONFIRM_LOCAL_MIGRATION=greenfuel_test. Verify the target with the DBA. From the repository root run `npx --no-install prisma migrate deploy --config prisma.local.config.ts`. Clear CONFIRM_LOCAL_MIGRATION. Inspect migration history and grant the restricted test privileges above.
2. **After test execution approval**, use a fresh, empty migrated greenfuel_test with no users or plants. Keep CRM_ENV=test and the test migrator in the dedicated test shell. Set TEST_DATABASE_URL using greenfuel_test_app on the identical host and port and CONFIRM_DB_TEST=greenfuel_test. Run `npm run prisma:generate` then `npm run test:db`. This creates random synthetic credentials and retains test records. No automated reset. Never run the development bootstrap on this test fixture. Clear the privileged shell afterwards. Use a disposable, separately authorized database for any rerun.
3. **Only after successful tests and separate development approval**, repeat the migration procedure with CRM_ENV=development, CONFIRM_LOCAL_MIGRATION=greenfuel_dev and the development migrator. Review and grant development runtime privileges. Do not reuse test credentials.
4. **After first administrator approval**, use a separate interactive terminal with CRM_ENV=development and the corresponding LOCAL_MIGRATION_URL. Clear the migration confirmation flag. Run `npm run prisma:generate` and `npm run bootstrap:local -- development`. Type the database name to confirm and enter the login, display name and password twice as prompted. Input is hidden. Store the new secret in the approved vault. The command refuses noninteractive use, operates only on an empty user table and records the first global grant and audit together under the migration's advisory lock. Never supply secrets as command arguments. Close the privileged terminal. No production or recovery mode.
5. For the local website copy .env.example to ignored .env.local. Set only CRM_ENV=development and DATABASE_URL for greenfuel_dev_app. Run `npm run dev`. Keep unrelated environment files and production secrets off the machine.

## Pending database acceptance

The opt-in suite exercises simultaneous first administrator requests, removal and deactivation conflicts, runtime privilege denial, duplicate membership rejection, failed audit rollback, valid and invalid credentials, session persistence, revocation, plant scope and inactive accounts. Verify actual browser login/logout and cookies, role isolation, audit immutability, grant transfer races, rollback and restore separately. No installation, migration or live database test has run in Phase 09B.
