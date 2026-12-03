#!/bin/sh
set -eu
mkdir -p backups
STAMP=$(date +%Y%m%d-%H%M%S)
# Archive both volumes so the binary files and their JSON metadata remain consistent.
docker run --rm -v course-library-uploads:/uploads:ro -v course-library-metadata:/metadata:ro -v "$PWD/backups:/backup" alpine:3.20 sh -c "cd / && tar czf /backup/course-library-$STAMP.tar.gz uploads metadata"
echo "Backup created: backups/course-library-$STAMP.tar.gz"
