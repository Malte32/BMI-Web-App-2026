#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist/docker
arch=$(docker info --format '{{.Architecture}}')
docker build -t bmi-tracker-frontend:latest .
docker build -t bmi-tracker-api:latest backend
docker pull postgres:16
docker save -o "dist/docker/bmi-tracker-${arch}.tar" bmi-tracker-frontend:latest bmi-tracker-api:latest postgres:16
cp docker-compose.images.yml dist/docker/compose.yml
cp docker/INSTALL.md dist/docker/INSTALL.md
printf 'Images und Startdateien: dist/docker (Architektur: %s)\n' "$arch"
