#!/bin/sh
set -eu
if [ "$#" -ne 1 ]; then echo "Usage: $0 backups/archive.tar.gz"; exit 1; fi
ARCHIVE=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
docker volume create course-library-uploads-restored >/dev/null
docker volume create course-library-metadata-restored >/dev/null
docker run --rm -v course-library-uploads-restored:/uploads -v course-library-metadata-restored:/metadata -v "$(dirname "$ARCHIVE"):/backup:ro" alpine:3.20 sh -c "cd / && tar xzf /backup/$(basename "$ARCHIVE")"
echo 'Restored volumes: course-library-uploads-restored, course-library-metadata-restored'
echo 'To test them, use docker-compose.restore.yml (see README).'
