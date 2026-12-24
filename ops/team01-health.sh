#!/usr/bin/env bash
# Healthcheck для CityDriveTech (team01) — код 0 при норме, 1 при проблеме (Блок 9)
set -u

FAIL=0

for svc in nginx php8.3-fpm mariadb; do
    if systemctl is-active --quiet "$svc"; then
        echo "OK   service $svc"
    else
        echo "FAIL service $svc"
        FAIL=1
    fi
done

HTTPS_CODE="$(curl -sk -o /dev/null -w '%{http_code}' https://team01.local/ || echo 000)"
if [ "$HTTPS_CODE" = "200" ]; then
    echo "OK   https://team01.local/ -> $HTTPS_CODE"
else
    echo "FAIL https://team01.local/ -> $HTTPS_CODE"
    FAIL=1
fi

HTTP_CODE="$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1/ || echo 000)"
if [ "$HTTP_CODE" = "200" ]; then
    echo "OK   http://127.0.0.1/ -> $HTTP_CODE"
else
    echo "FAIL http://127.0.0.1/ -> $HTTP_CODE"
    FAIL=1
fi

DISK="$(df --output=pcent / | tail -1 | tr -dc '0-9')"
if [ -n "$DISK" ] && [ "$DISK" -lt 85 ]; then
    echo "OK   disk / ${DISK}%"
else
    echo "FAIL disk / ${DISK:-unknown}%"
    FAIL=1
fi

exit "$FAIL"
