#!/bin/bash
set -euo pipefail
case "${1:-}" in mysql|mysqldump) sigae_client=$1; shift ;; *) exit 2 ;; esac
umask 077
sigae_config=$(mktemp)
trap 'rm -f "$sigae_config"' EXIT
if [ "${SIGAE_CLIENT_ADMIN:-0}" = 1 ]; then
    [ "$(id -u)" = 0 ] || exit 1
    export SIGAE_DB_USER=root DB_HOST=127.0.0.1
    export SIGAE_CLIENT_PASSWORD_FILE=/run/sigae/root_password
else
    [[ "${SIGAE_DB_USER:-}" =~ ^sigae_[a-z0-9_]+$ ]] || exit 1
fi
sigae_password=$(cat "${SIGAE_CLIENT_PASSWORD_FILE:-/run/sigae/db_password}")
[[ "$sigae_password" =~ ^[a-f0-9]{64}$ ]] || { echo 'Invalid private SQL password file.' >&2; exit 1; }
[[ "${DB_HOST:-127.0.0.1}" =~ ^[a-z0-9.-]+$ ]] || exit 1
printf '[client]\nhost=%s\nport=3306\nuser=%s\npassword=%s\n' "${DB_HOST:-127.0.0.1}" "$SIGAE_DB_USER" "$sigae_password" > "$sigae_config"
unset sigae_password
"$sigae_client" --defaults-extra-file="$sigae_config" "$@"
