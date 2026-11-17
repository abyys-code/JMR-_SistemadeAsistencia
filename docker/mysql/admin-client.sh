#!/bin/bash
set -euo pipefail
# Only an explicit administrator inside the DB container can use this local account.
export SIGAE_CLIENT_ADMIN=1
exec /opt/sigae/client.sh mysql "$@"
