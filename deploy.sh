#!/usr/bin/env bash
# deploy.sh — воспроизводимое развёртывание CityDriveTech (team01) на Ubuntu 24.04 (Блок 10)
set -euo pipefail

SRC="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="/var/www/team01-site"
DB_NAME="team01_db"
DB_USER="team01_user"
DOMAIN="team01.local"

echo "[1/8] Обновление пакетов и установка зависимостей"
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
    nginx mariadb-server mariadb-client \
    php8.3-fpm php8.3-cli php8.3-mysql php8.3-mbstring php8.3-xml php8.3-curl php8.3-zip \
    curl git rsync file tree net-tools openssl ufw plocate

echo "[2/8] Запись локального домена ${DOMAIN} в /etc/hosts"
if ! grep -qE "\\s${DOMAIN}(\\s|\$)" /etc/hosts; then
    echo "127.0.0.1 ${DOMAIN}" | sudo tee -a /etc/hosts >/dev/null
fi

echo "[3/8] Развёртывание файлов сайта в ${APP_DIR}"
sudo mkdir -p "${APP_DIR}" "${APP_DIR}/logs" "${APP_DIR}/public/uploads"
sudo rsync -a --delete \
    --exclude='.env' \
    --exclude='logs/*.log' \
    --exclude='public/uploads/*' \
    "${SRC}/site/" "${APP_DIR}/"

if [ ! -f "${APP_DIR}/.env" ]; then
    DB_PASS="$(openssl rand -hex 16)"
    sudo tee "${APP_DIR}/.env" >/dev/null <<EOF
DB_HOST=localhost
DB_NAME=${DB_NAME}
DB_USER=${DB_USER}
DB_PASS=${DB_PASS}
APP_DEBUG=0
EOF
else
    DB_PASS="$(sudo awk -F= '/^DB_PASS=/{print $2}' "${APP_DIR}/.env" | tr -d '\r\n')"
fi

sudo chown -R www-data:www-data "${APP_DIR}"
sudo find "${APP_DIR}" -type d -exec chmod 755 {} \;
sudo find "${APP_DIR}" -type f -exec chmod 644 {} \;
sudo chmod 640 "${APP_DIR}/.env"
sudo chmod 750 "${APP_DIR}/logs"
sudo touch "${APP_DIR}/logs/auth.log"
sudo chown www-data:www-data "${APP_DIR}/logs/auth.log"
sudo chmod 640 "${APP_DIR}/logs/auth.log"

echo "[4/8] Инициализация MariaDB (${DB_NAME} и пользователь ${DB_USER}@localhost)"
sudo systemctl enable --now mariadb
sudo mariadb -e "CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
sudo mariadb -e "CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}'; ALTER USER '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}'; GRANT SELECT, INSERT, UPDATE, DELETE ON \`${DB_NAME}\`.* TO '${DB_USER}'@'localhost'; FLUSH PRIVILEGES;"
sudo mariadb "${DB_NAME}" < "${SRC}/db/schema.sql"
sudo mariadb "${DB_NAME}" < "${SRC}/db/seed.sql"

sudo tee /root/.my-team.cnf >/dev/null <<EOF
[client]
user=${DB_USER}
password=${DB_PASS}
host=localhost
EOF
sudo chmod 600 /root/.my-team.cnf

echo "[5/8] Настройка PHP 8.3-FPM"
sudo cp "${SRC}/php/99-citydrive.ini" /etc/php/8.3/fpm/conf.d/99-citydrive.ini
sudo touch /var/log/php8.3-fpm.log
sudo chown www-data:adm /var/log/php8.3-fpm.log
sudo chmod 640 /var/log/php8.3-fpm.log
sudo systemctl enable --now php8.3-fpm
sudo systemctl restart php8.3-fpm

echo "[6/8] Настройка SSL и nginx (включая gzip)"
sudo mkdir -p /etc/nginx/ssl
if [ ! -f /etc/nginx/ssl/team01.crt ] || [ ! -f /etc/nginx/ssl/team01.key ]; then
    sudo openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout /etc/nginx/ssl/team01.key \
        -out /etc/nginx/ssl/team01.crt \
        -subj "/C=RU/ST=Moscow/L=Moscow/O=CityDriveTech/CN=${DOMAIN}"
    sudo chmod 600 /etc/nginx/ssl/team01.key
fi

if [ ! -f /etc/nginx/nginx.conf.bak-team01 ]; then
    sudo cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.bak-team01
fi
sudo sed -i -E 's/^\s*#\s*(gzip_vary on;)/\t\1/' /etc/nginx/nginx.conf
sudo sed -i -E 's/^\s*#\s*(gzip_comp_level 6;)/\t\1/' /etc/nginx/nginx.conf
sudo sed -i -E 's/^\s*#\s*(gzip_types .*)/\t\1/' /etc/nginx/nginx.conf
sudo sed -i -E 's/^\s*#\s*(server_tokens off;)/\t\1/' /etc/nginx/nginx.conf
if ! grep -q 'gzip_min_length' /etc/nginx/nginx.conf; then
    sudo sed -i '/gzip on;/a\\tgzip_min_length 1024;' /etc/nginx/nginx.conf
fi

sudo cp "${SRC}/nginx/team01-site.conf" /etc/nginx/sites-available/team01-site.conf
sudo ln -sf /etc/nginx/sites-available/team01-site.conf /etc/nginx/sites-enabled/team01-site.conf
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx

echo "[7/8] Установка скриптов бэкапа, healthcheck и logrotate"
sudo cp "${SRC}/ops/team01-backup.sh" /usr/local/bin/team01-backup.sh
sudo cp "${SRC}/ops/team01-health.sh" /usr/local/bin/team01-health.sh
sudo chmod 700 /usr/local/bin/team01-backup.sh
sudo chmod 755 /usr/local/bin/team01-health.sh

sudo cp "${SRC}/ops/team01-backup.service" /etc/systemd/system/team01-backup.service
sudo cp "${SRC}/ops/team01-backup.timer" /etc/systemd/system/team01-backup.timer
sudo systemctl daemon-reload
sudo systemctl enable --now team01-backup.timer

sudo cp "${SRC}/ops/logrotate-team01" /etc/logrotate.d/team01
sudo chmod 644 /etc/logrotate.d/team01

echo "[8/8] Финальная проверка healthcheck"
sleep 1
sudo /usr/local/bin/team01-health.sh
echo "Развёртывание CityDriveTech успешно завершено."
