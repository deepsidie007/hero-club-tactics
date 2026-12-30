#!/usr/bin/env bash
# Run only in an authorized trusted environment with libpq credentials configured.
set -euo pipefail
umask 077
if [[ $# != 1 ]]; then echo "Usage: $0 PRIVATE_BACKUP_DIRECTORY (configure libpq connection first)" >&2; exit 2; fi
: "${PGHOST:?Set PGHOST to the authorized database host}"
: "${PGDATABASE:?Set PGDATABASE to the intended database}"
: "${PGUSER:?Set PGUSER to the authorized backup user}"
command -v pg_dump >/dev/null
command -v pg_restore >/dev/null
command -v sha256sum >/dev/null
mkdir -p -- "$1"
out=$(mktemp -d "$1/hct-backup-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")
trap 'echo "Backup not verified; preserve incomplete output privately: $out" >&2' ERR
pg_dump --format=custom --no-owner --no-privileges --file="$out/database.dump"
pg_restore --list "$out/database.dump" > "$out/contents.txt"
(cd "$out" && sha256sum database.dump > SHA256SUMS && sha256sum -c SHA256SUMS)
echo "Private archive written: $out; a restore to a separate disposable database is still required."
