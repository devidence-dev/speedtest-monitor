#!/bin/sh
# Fail when files under resources/ (other than resources/css/tokens.css) contain
# raw colors (#hex, rgb(, rgba(, hsl(, oklch() or Tailwind arbitrary values (e.g. p-[13px]).
set -eu

cd "$(dirname "$0")/.."

PATTERN='#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?|oklch)\(|[a-z0-9]-\[[^][:space:]]+\]'
FILES=$(find resources -type f ! -path 'resources/css/tokens.css' | sort)

if [ -z "$FILES" ]; then
    exit 0
fi

# shellcheck disable=SC2086
if OUTPUT=$(printf '%s\n' "$FILES" | xargs grep -nEH "$PATTERN" 2>/dev/null); then
    echo "FAIL: raw colors or Tailwind arbitrary values found outside resources/css/tokens.css:" >&2
    echo "$OUTPUT" >&2
    exit 1
fi
