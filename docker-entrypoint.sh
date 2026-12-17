#!/bin/sh
set -eu
if [ "${BLINDUI_DB:-}" = /data/polls/blindui.sqlite ]; then
  mountpoint -q /data || { echo 'Missing persistent volume' >&2; exit 1; }
  install -d -m 700 -o node -g node /data/polls
fi
exec gosu node "$@"
