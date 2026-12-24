#!/usr/bin/env bash
# Резервное копирование базы team01_db и файлов сайта /var/www/team01-site (Блок 9)
set -euo pipefail

BACKUP_DIR="/var/backups/team01"
DATE="$(date +%F_%H-%M-%S)"
KEEP_DAYS=7

mkdir -p "$BACKUP_DIR"

# 1. Дамп MariaDB (учётные данные берутся из /root/.my-team.cnf, не из командной строки)
mysqldump --defaults-extra-file=/root/.my-team.cnf --single-transaction --routines team01_db \
    | gzip > "$BACKUP_DIR/db-${DATE}.sql.gz"

# 2. Архив файлов сайта
tar -czf "$BACKUP_DIR/files-${DATE}.tar.gz" -C /var/www team01-site

# 3. Ротация архивов старше 7 дней
find "$BACKUP_DIR" -type f -name '*.gz' -mtime +"$KEEP_DAYS" -delete

chmod 600 "$BACKUP_DIR"/*.gz
echo "[$(date '+%F %T')] backup ok: db-${DATE}.sql.gz, files-${DATE}.tar.gz ($(find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.gz' | wc -l) files total)"
