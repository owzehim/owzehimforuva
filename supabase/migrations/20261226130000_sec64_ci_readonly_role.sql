-- SEC-64 (CITS report v5): a read-only database account for the GitHub Actions
-- jobs (backup, permission check, schema snapshot) instead of `postgres`.
--
-- It can read every table (a backup must) but cannot change data, structure,
-- roles or passwords. BYPASSRLS is needed so a dump contains every row.
-- It is created WITHOUT a password, so nobody can sign in with it until
-- scripts/set-ci-db-password.ps1 sets one. The password is never in this file.

BEGIN;

DO $role$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ci_readonly') THEN
    CREATE ROLE ci_readonly;
  END IF;
END
$role$;

ALTER ROLE ci_readonly WITH LOGIN BYPASSRLS NOCREATEDB NOCREATEROLE INHERIT CONNECTION LIMIT 5;
ALTER ROLE ci_readonly SET default_transaction_read_only = on;
ALTER ROLE ci_readonly SET statement_timeout = '10min';
GRANT pg_read_all_data TO ci_readonly;

COMMIT;
