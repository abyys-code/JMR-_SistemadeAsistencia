#!/bin/bash
set -euo pipefail
[[ "${MYSQL_DATABASE:-}" =~ ^sigae_[a-z0-9_]+$ ]] || exit 1
# TCP and authenticated schema checks avoid the temporary init-only socket server.
exec /opt/sigae/client.sh mysql --connect-timeout=3 --batch --skip-column-names "$MYSQL_DATABASE" \
    -e 'SELECT 1 FROM roles LIMIT 1; SELECT 1 FROM operaciones_qr LIMIT 1; SELECT 1 FROM secciones_periodos LIMIT 1;'
