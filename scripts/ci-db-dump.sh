#!/usr/bin/env bash
# SEC-64: `supabase db dump` for the GitHub Actions jobs, usable with the
# read-only account ci_readonly.
#
# The CLI's own dump switches to the `postgres` role first, which a read-only
# account must not be able to do. This takes the exact script the CLI would run
# (--dry-run), removes only that switch, and runs it in the same Postgres image.
# It works with the `postgres` account too, so the secret can be changed (or
# changed back) without touching the workflows.
#
# Usage: DB_URL=postgresql://... scripts/ci-db-dump.sh <output file> [supabase db dump flags]
# Prints nothing from the database and never prints the address or password.
set -euo pipefail

PG_IMAGE="public.ecr.aws/supabase/postgres:17.6.1.111@sha256:dda62da900896d4a8f1cf687cd9912c8d3ea4ad442c9273c27848fa8f42da6cc"

out="$1"
shift

# Connection details from DB_URL, decoded; passed on as environment variables only.
url_part() {
  python3 -c '
import os, sys
from urllib.parse import unquote, urlsplit
url = urlsplit(os.environ["DB_URL"])
print({"host": url.hostname, "port": str(url.port or 5432), "user": unquote(url.username or ""),
       "password": unquote(url.password or ""), "database": url.path.lstrip("/") or "postgres"}[sys.argv[1]])
' "$1"
}
PGHOST="$(url_part host)"
PGPORT="$(url_part port)"
PGUSER="$(url_part user)"
PGPASSWORD="$(url_part password)"
PGDATABASE="$(url_part database)"
export PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE

# The CLI writes the connection details into the script as well: remove them.
script="$(supabase db dump --db-url "$DB_URL" "$@" --dry-run 2>/dev/null \
  | sed -E '/^export PG(HOST|PORT|USER|PASSWORD|DATABASE)=/d; /^ *--role "postgres" \\$/d')"

grep -q '^pg_dump' <<<"$script" || { echo "::error::the Supabase CLI printed no dump script"; exit 1; }
if grep -Eq -- '--role[ =]|PGPASSWORD' <<<"$script"; then
  echo "::error::the Supabase CLI dump script changed; review scripts/ci-db-dump.sh"
  exit 1
fi

docker run --rm -i --network "${CI_DUMP_NETWORK:-host}" --entrypoint bash \
  -e PGHOST -e PGPORT -e PGUSER -e PGPASSWORD -e PGDATABASE \
  "$PG_IMAGE" -s <<<"$script" > "$out"
