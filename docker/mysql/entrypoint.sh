#!/bin/bash
set -euo pipefail
source /opt/sigae/prepare-secrets.sh
exec /usr/local/bin/docker-entrypoint.sh "$@"
