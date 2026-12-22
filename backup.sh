#!/bin/sh
# Run under a dedicated service account with a protected MySQL option file.
set -eu
umask 077
: "${BACKUP_DIR:?Set BACKUP_DIR outside the web root}"
: "${MYSQL_CONFIG:?Set MYSQL_CONFIG to a private absolute path}"
: "${MYSQL_DATABASE:?Set MYSQL_DATABASE}"
mkdir -p "$BACKUP_DIR"
tmp=$(mktemp "$BACKUP_DIR/.backup.XXXXXX")
trap 'rm -f "$tmp"' EXIT
mysqldump --defaults-extra-file="$MYSQL_CONFIG" --no-tablespaces --set-gtid-purged=OFF --single-transaction --quick --default-character-set=utf8mb4 "$MYSQL_DATABASE" > "$tmp"
gzip -c "$tmp" > "$tmp.gz"
gzip -t "$tmp.gz"
mv "$tmp.gz" "$BACKUP_DIR/medroute-$(date +%Y%m%d-%H%M%S).sql.gz"
