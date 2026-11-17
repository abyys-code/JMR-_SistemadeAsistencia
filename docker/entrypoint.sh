#!/bin/sh
set -eu
if [ "$(id -u)" = 0 ]; then
    install -d -o root -g www-data -m 0750 /run/sigae
    php /opt/sigae/prepare-env.php
    chown root:www-data /run/sigae/backend-config
    chmod 0440 /run/sigae/backend-config
    install -d -o www-data -g www-data -m 0700 \
        /var/www/sigae/backend/storage/sessions /var/lib/sigae/tmp /var/lib/sigae/uploads
fi
php /opt/sigae/check-env.php
if [ "${1:-}" = apache2-foreground ]; then
    if [ "${SIGAE_DEV_ADMIN:-0}" = 1 ]; then
        php /opt/sigae/dev-admin.php
    fi
    case "${SIGAE_TLS:-off}" in
        on)
            case "${SIGAE_DOMAIN:-}" in
                ''|*[!a-zA-Z0-9.-]*) echo 'SIGAE_DOMAIN is invalid.' >&2; exit 1 ;;
            esac
            test -s "/etc/letsencrypt/live/$SIGAE_DOMAIN/fullchain.pem"
            test -s "/etc/letsencrypt/live/$SIGAE_DOMAIN/privkey.pem"
            a2dissite 000-default >/dev/null
            a2ensite sigae-https >/dev/null
            /bin/sh /opt/sigae/watch-certificate.sh &
            ;;
        off|tunnel) ;;
        *) echo 'SIGAE_TLS must be on, off or tunnel.' >&2; exit 1 ;;
    esac
    apache2ctl configtest
fi
exec docker-php-entrypoint "$@"
