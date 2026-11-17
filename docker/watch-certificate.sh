#!/bin/sh
set -eu
certificate="/etc/letsencrypt/live/$SIGAE_DOMAIN/fullchain.pem"
previous=$(sha256sum "$certificate")
while sleep 300; do
    current=$(sha256sum "$certificate")
    if [ "$previous" != "$current" ]; then
        if apache2ctl configtest && apache2ctl graceful; then
            previous=$current
            echo 'SIGAE TLS certificate reloaded.'
        fi
    fi
done
