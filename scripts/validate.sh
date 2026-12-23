#!/bin/sh
# Validation gate for every change: Go and secret checks, Biome, TypeScript, and test coverage.
# The shared checks and their pinned versions live in https://github.com/devidence-dev/dev-gate.
# Usage: scripts/validate.sh [--fix]
set -eu
cd "$(dirname "$0")/.."

GO_IMAGE=golang:1.27.5-trixie
NODE_IMAGE=node:24-trixie
MIN_COVERAGE=80
CACHE="${XDG_CACHE_HOME:-$HOME/.cache}"

command -v gate >/dev/null 2>&1 || {
	echo "FAIL: gate is not on PATH (install: https://github.com/devidence-dev/dev-gate)" >&2
	exit 1
}

case "$*" in
"" | --fix) ;;
*)
	echo "usage: scripts/validate.sh [--fix]" >&2
	exit 2
	;;
esac

# gate only counts coverage inside the tested package, and the tests in tests/feature cover the other
# packages, so the minimum is checked below instead...
# shellcheck disable=SC2086
GATE_GO_IMAGE=$GO_IMAGE GATE_MIN_COVERAGE=0 GATE_COGNIT_IGNORE='^node_modules/' gate go $* --gofmt --cognit --biome

echo "==> coverage over all packages (minimum ${MIN_COVERAGE}%)"
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -e GOFLAGS=-buildvcs=false \
	-e GOCACHE=/cache/go-build -e GOMODCACHE=/cache/go-mod -v "$CACHE:/cache" -v "$PWD:/app" -w /app "$GO_IMAGE" \
	sh -c 'go test -coverpkg=./... -coverprofile=/tmp/c ./... >/tmp/log || { cat /tmp/log; exit 1; }
		grep -vE "^app/(main\.go|database/(seeders|factories)/)" /tmp/c >/tmp/kept
		go tool cover -func=/tmp/kept | awk -v min="$1" "/^total:/ { print \$3; exit (\$3 + 0 < min) }"' sh "$MIN_COVERAGE" || {
	echo "FAIL: tests failed or coverage is below ${MIN_COVERAGE}%" >&2
	exit 1
}

echo "==> tokens"
sh scripts/check-tokens.sh

echo "==> tsc and js tests ($NODE_IMAGE)"
mkdir -p "$CACHE/npm"
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -e npm_config_cache=/cache -v "$CACHE/npm:/cache" -v "$PWD:/app" -w /app "$NODE_IMAGE" \
	sh -c 'npm ci --ignore-scripts --prefer-offline --no-audit --no-fund >/dev/null && npm run --silent types:check && npm test'
echo "==> validation passed"
