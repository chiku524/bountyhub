#!/bin/sh
# Make sure the mounted data folder belongs to the unprivileged `node` user
# (Docker creates a missing bind-mount folder as root), then drop root.
set -e
if [ "$(id -u)" = "0" ]; then
  chown -R node:node /data
  exec setpriv --reuid=node --regid=node --init-groups "$@"
fi
exec "$@"
