#!/usr/bin/env bash
set -euo pipefail

url="${1:?Usage: check-pages-health.sh <url>}"
attempts="${HEALTH_CHECK_ATTEMPTS:-12}"
interval="${HEALTH_CHECK_INTERVAL:-10}"
origin="$(sed -E 's#^(https?://[^/]+).*#\1#' <<< "$url")"

for attempt in $(seq 1 "$attempts"); do
  html_file="$(mktemp)"
  if curl --fail --silent --show-error --location --max-time 15 "$url" --output "$html_file" &&
    grep -Fq '<div id="root"></div>' "$html_file"; then
    asset_path="$(grep -oE 'src="[^"]+\.js"' "$html_file" | head -n 1 | cut -d '"' -f 2 || true)"
    if [[ -n "$asset_path" ]] &&
      curl --fail --silent --show-error --location --max-time 15 "$origin$asset_path" --output /dev/null; then
      rm -f "$html_file"
      echo "Pages health check passed: HTML and JavaScript bundle are reachable at $url"
      exit 0
    fi
  fi
  rm -f "$html_file"

  if (( attempt < attempts )); then
    echo "Pages is not ready (attempt $attempt/$attempts); retrying in ${interval}s."
    sleep "$interval"
  fi
done

echo "Pages health check failed after $attempts attempts: $url" >&2
exit 1
