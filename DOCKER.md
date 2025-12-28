# Docker Guide for com-skip-converter

This single-file guide combines quick usage, configuration, implementation notes, and a compact quick-reference for running com-skip-converter with Docker and Docker Compose.

## Contents

- Quick Start
- Configuration
- Docker Compose
- Running Conversions
- Quick Reference
- Scheduling with Cron
- Logging
- Image Versioning
- Implementation & CI (summary)
- Manual Docker Usage
- Troubleshooting
- Best Practices

## Quick Start

1. Clone and setup:

```bash
git clone https://github.com/AndyG-0/com-skip-convertor.git
cd com-skip-convertor
cp .env.example .env
```

2. Create directories:

```bash
mkdir -p input output logs
```

3. Build and run:

```bash
docker-compose build
docker-compose up -d
docker-compose logs -f com-skip-converter
```

Converted files will appear in `output/`.

## Configuration

All configuration is via the `.env` file (copy `.env.example` to `.env`). Key variables:

- `CRON_SCHEDULE` — cron syntax (default: `0 2 * * *`)
- `CONVERT_TO` — `edl`, `cut` or `auto` (default: `auto`, which creates the missing counterpart based on found files)
- `AUTO_OVERWRITE` — `true`/`false` (default: `false`)
- `RECURSIVE` — `true`/`false` (default: `true`)
- `VERBOSE` — `true`/`false` (default: `false`)
- `DRY_RUN` — `true`/`false` (default: `false`)
- `TZ` — timezone (default: `UTC`)
- `HOST_INPUT_DIR`, `HOST_OUTPUT_DIR`, `HOST_LOGS_DIR` — host volume paths (defaults: `./input`, `./output`, `./logs`)
- `INPUT_DIRS` — optional comma-separated list of input folders inside the container (useful when mounting multiple host folders)
- `OUTPUT_DIRS` — optional comma-separated list of output folders matching `INPUT_DIRS` (leave unset to write next to sources)
- Resource limits: `DOCKER_CPU_LIMIT`, `DOCKER_MEMORY_LIMIT`, etc.

Examples:

```bash
# Convert all .cut files to .edl
CONVERT_TO=edl

# Run every 4 hours
CRON_SCHEDULE=0 */4 * * *

# Dry run to preview conversions
DRY_RUN=true
```

## Docker Compose

Start / stop:

```bash
docker-compose up -d         # start background
docker-compose up            # foreground (debug)
docker-compose stop          # stop
docker-compose down -v       # remove containers and volumes
```

View logs:

```bash
docker-compose logs -f com-skip-converter
docker-compose logs -n 100 com-skip-converter
tail -f logs/converter.log
```

## Running Conversions

Scheduled (via container cron): set `CRON_SCHEDULE` in `.env` and start the container.

On demand:

```bash
docker-compose exec com-skip-converter /app/docker-entrypoint.sh once
docker-compose exec com-skip-converter node /app/bin/convert.js --to edl --recursive /data/input
```

Manual conversion examples (inside container):

```bash
node /app/bin/convert.js --to edl --yes /data/input/myfile.cut
```

## Quick Reference

Common commands:

```bash
bash setup-docker.sh
docker-compose build
docker-compose up -d
docker-compose down
docker-compose logs -f
docker-compose exec com-skip-converter sh
```

Quick config changes:

```bash
# Edit .env
docker-compose restart
```

Common environment defaults:

| Variable | Default | Options |
|----------|---------|---------|
| CONVERT_TO | edl | edl, cut |
| CRON_SCHEDULE | 0 2 * * * | cron syntax |
| AUTO_OVERWRITE | false | true, false |
| RECURSIVE | true | true, false |
| DRY_RUN | false | true, false |
| VERBOSE | false | true, false |
| TZ | UTC | Any timezone |

Monitoring & debugging:

```bash
docker-compose ps
docker-compose config
docker-compose logs --tail 100 com-skip-converter
docker inspect com-skip-converter
docker stats com-skip-converter
du -sh input/ output/ logs/
```

## Scheduling with Cron

The container uses `dcron` to run scheduled conversions. Provide a cron expression in `CRON_SCHEDULE`.

Cron quick layout:

```
* * * * *
┬ ┬ ┬ ┬ ┬
│ │ │ │ │
│ │ │ │ └ day of week (0 - 6)
│ │ │ └──── month (1 - 12)
│ │ └──────── day of month (1 - 31)
│ └────────── hour (0 - 23)
└──────────── minute (0 - 59)
```

Examples: `0 2 * * *` (daily 2:00), `*/30 * * * *` (every 30 minutes), `0 */4 * * *` (every 4 hours).

## Logging

Log locations:

- Container: `/data/logs/converter.log`
- Host: `./logs/converter.log`

Follow logs:

```bash
docker-compose logs -f com-skip-converter
tail -f logs/converter.log
```

## Image Versioning

Image tags produced by CI:

- `latest`, branch tags (e.g., `main`), commit-sha tags, and semantic version tags (`1.2.3`, `1.2`, `1`).

To pin an image in `docker-compose.yml`:

```yaml
services:
  com-skip-converter:
    image: ghcr.io/andyg-0/com-skip-converter:1.2.3
```

## Implementation & CI (summary)

This project provides a complete Docker implementation (multi-stage Dockerfile, `docker-entrypoint.sh`, `docker-compose.yml`, `.dockerignore`, and `.env.example`) designed for production-friendly builds and secure runtime.

Key points:

- Multi-stage Node.js build using Alpine for small images.
- `dcron` installed in image for schedule runs; entrypoint supports `once` and `cron` modes.
- Container runs as a non-root user (UID 1000) for security.
- `.env.example` documents all environment variables and sensible defaults.
- GitHub Actions workflow builds and publishes images to `ghcr.io/andyg-0/com-skip-converter` with multi-tag strategy (version, minor, major, latest, branch, sha).

Developer quick checklist:

```bash
bash setup-docker.sh   # creates directories and copies .env
docker-compose build
docker-compose up -d
docker-compose run --rm com-skip-converter /app/docker-entrypoint.sh once
```

## Manual Docker Usage

Build image:

```bash
docker build -t com-skip-converter:latest .
```

Run with volumes and environment:

```bash
docker run -d --name com-skip-converter \
  -e CRON_SCHEDULE="0 2 * * *" \
  -e CONVERT_TO=edl \
  -v $(pwd)/input:/data/input \
  -v $(pwd)/output:/data/output \
  -v $(pwd)/logs:/data/logs \
  com-skip-converter:latest

# Run once and exit
docker run --rm -v $(pwd)/input:/data/input -v $(pwd)/output:/data/output com-skip-converter:latest /app/docker-entrypoint.sh once
```

## Troubleshooting

Files not converting:

```bash
ls -la input/
ls -la input/*.{edl,cut}
docker-compose logs -f com-skip-converter
docker-compose exec com-skip-converter /app/docker-entrypoint.sh once
```

Cron not firing:

```bash
grep CRON_SCHEDULE .env
docker-compose logs -f com-skip-converter | grep -i cron
# For testing, set CRON_SCHEDULE=*/5 * * * * and restart
```

Permissions issues:

```bash
chmod 777 input output logs
chown 1000:1000 input output logs
```

Disk or memory issues:

```bash
du -sh logs/
truncate -s 10M logs/converter.log
docker-compose down
docker-compose up -d
```

## Best Practices

- Start with `DRY_RUN=true` to preview conversions.
- Use `AUTO_OVERWRITE=true` for unattended scheduled runs.
- Enable `RECURSIVE=true` to process subdirectories automatically.
- Pin image versions in production; avoid `:latest`.
- Monitor `logs/converter.log` regularly and back up input files.

## Support

Report issues or request features via the GitHub repository: https://github.com/AndyG-0/com-skip-convertor

