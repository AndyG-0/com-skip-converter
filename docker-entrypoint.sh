#!/bin/sh
set -e

# Docker entrypoint script for com-skip-converter with cron scheduling support

# Log function
log() {
  echo "[$(date +'%Y-%m-%d %H:%M:%S')] $*" | tee -a "${LOG_FILE}"
}

# Setup logging
LOG_DIR="${LOG_DIR:-/data/logs}"
LOG_FILE="${LOG_DIR}/converter.log"
mkdir -p "${LOG_DIR}"
touch "${LOG_FILE}"

# Load environment variables with defaults
CRON_SCHEDULE="${CRON_SCHEDULE:-0 2 * * *}"
# Default CONVERT_TO to 'auto' (detect and create the missing counterpart)
CONVERT_TO="${CONVERT_TO:-auto}"
# INPUT_DIR is kept for single-input backwards compatibility. Prefer INPUT_DIRS for multiple mounts (comma-separated)
INPUT_DIR="${INPUT_DIR:-/data/input}"
INPUT_DIRS="${INPUT_DIRS:-}"
# OUTPUT_DIR is a global override. For multiple outputs, use OUTPUT_DIRS (comma-separated) or leave empty to write next to source files
OUTPUT_DIR="${OUTPUT_DIR:-}"
OUTPUT_DIRS="${OUTPUT_DIRS:-}"
AUTO_OVERWRITE="${AUTO_OVERWRITE:-false}"
RECURSIVE="${RECURSIVE:-true}"
VERBOSE="${VERBOSE:-false}"
DRY_RUN="${DRY_RUN:-false}"

# Ensure directories exist (only create those that are explicitly configured)
if [ -n "${INPUT_DIR}" ]; then
  mkdir -p "${INPUT_DIR}"
fi
if [ -n "${OUTPUT_DIR}" ]; then
  mkdir -p "${OUTPUT_DIR}"
fi
mkdir -p "${LOG_DIR}"

log "=== com-skip-converter started ==="
log "Convert to: ${CONVERT_TO}"
log "Input dir: ${INPUT_DIR}"
log "Output dir: ${OUTPUT_DIR}"
log "Cron schedule: ${CRON_SCHEDULE}"
log "Auto-overwrite: ${AUTO_OVERWRITE}"
log "Recursive: ${RECURSIVE}"
log "Verbose: ${VERBOSE}"
log "Dry-run: ${DRY_RUN}"

# Function to run the conversion across one or more inputs
run_conversion() {
  log "Starting conversion run..."

  # Build base command pieces
  CONVERT_BIN="${CONVERT_BIN:-/app/bin/convert.js}"
  BASE_CMD="node ${CONVERT_BIN} --to ${CONVERT_TO}"
  if [ "${AUTO_OVERWRITE}" = "true" ]; then
    BASE_CMD="${BASE_CMD} --yes"
  else
    BASE_CMD="${BASE_CMD} --no"
  fi
  if [ "${RECURSIVE}" = "true" ]; then
    BASE_CMD="${BASE_CMD} --recursive"
  fi
  if [ "${VERBOSE}" = "true" ]; then
    BASE_CMD="${BASE_CMD} --verbose"
  fi

  # Build list of input dirs
  INPUT_LIST=()
  if [ -n "${INPUT_DIRS}" ]; then
    # comma-separated list
    IFS=',' read -r -a INPUT_LIST <<< "${INPUT_DIRS}"
  else
    # Use INPUT_DIR: if it contains subdirectories with files, treat each subdir as an input folder, otherwise use it directly
    if [ -d "${INPUT_DIR}" ]; then
      CHILD_COUNT=$(find "${INPUT_DIR}" -mindepth 1 -maxdepth 1 -type d | wc -l)
      if [ "$CHILD_COUNT" -gt 0 ]; then
        for d in "${INPUT_DIR}"/*; do
          [ -d "$d" ] || continue
          # Only include directories that contain .edl or .cut files
          if find "$d" -maxdepth 1 -type f \( -iname "*.edl" -o -iname "*.cut" \) | grep -q .; then
            INPUT_LIST+=("$d")
          fi
        done
      else
        INPUT_LIST+=("${INPUT_DIR}")
      fi
    else
      log "Input path does not exist: ${INPUT_DIR}"
      return 1
    fi
  fi

  # If OUTPUT_DIRS is provided, split into array. If OUTPUT_DIR provided single, use that for all inputs.
  OUTPUT_LIST=()
  if [ -n "${OUTPUT_DIRS}" ]; then
    IFS=',' read -r -a OUTPUT_LIST <<< "${OUTPUT_DIRS}"
  elif [ -n "${OUTPUT_DIR}" ]; then
    # apply same output to all inputs
    for i in "${INPUT_LIST[@]}"; do OUTPUT_LIST+=("${OUTPUT_DIR}"); done
  fi

  # Iterate inputs and run converter
  for idx in "${!INPUT_LIST[@]}"; do
    inp="${INPUT_LIST[$idx]}";
    out=""
    if [ ${#OUTPUT_LIST[@]} -gt $idx ]; then out="${OUTPUT_LIST[$idx]}"; fi

    CMD="$BASE_CMD"
    if [ -n "$out" ]; then
      CMD="$CMD --out '$out'"
    fi
    CMD="$CMD '$inp'"

    log "Running: $CMD"

    if [ "${DRY_RUN}" = "true" ]; then
      log "DRY-RUN MODE: Would execute: $CMD"
      continue
    fi

    if eval "$CMD" >> "${LOG_FILE}" 2>&1; then
      log "Conversion for ${inp} completed successfully"
      touch "${LOG_DIR}/healthcheck"
    else
      log "Conversion for ${inp} failed (see ${LOG_FILE})"
    fi
  done

  log "---"
}

# Run conversion once if command is "once"
if [ "$1" = "once" ]; then
  run_conversion
  exit $?
fi

# Run conversion immediately and schedule cron
if [ "$1" = "cron" ] || [ -z "$1" ]; then
  # Run once immediately in background
  run_conversion &
  
  # Start cron daemon
  log "Starting cron scheduler with schedule: ${CRON_SCHEDULE}"
  
  # Create crontab entry which runs the full entrypoint once (this will iterate all configured inputs)
  CRON_CMD="cd /app && ./docker-entrypoint.sh once >> ${LOG_FILE} 2>&1"

  # Add cron job
  CRONTAB_ENTRY="${CRON_SCHEDULE} ${CRON_CMD}"
  echo "${CRONTAB_ENTRY}" | crontab -

  log "Crontab entry added: ${CRONTAB_ENTRY}"
  
  # Start crond in foreground
  log "Crond started in foreground mode"
  exec dcron -f -l 2 >> "${LOG_FILE}" 2>&1
fi

# Unknown command
log "Unknown command: $1"
echo "Usage: $0 [once|cron]"
echo "  once - Run conversion once and exit"
echo "  cron - Run conversion now and schedule with cron (default)"
exit 1
