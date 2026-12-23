#!/bin/sh
# Checks a built speedtest-monitor image without a network, root, or writable root filesystem.
# Usage: scripts/check-image.sh IMAGE
set -eu

if [ "$#" -ne 1 ]; then
	echo "usage: scripts/check-image.sh IMAGE" >&2
	exit 2
fi

IMAGE="$1"
PROBE_IMAGE=node:26.15.1-trixie
RUN_ID="stm-check-$$-$(date +%s)"
VOLUME="${RUN_ID}-data"
SERVER="${RUN_ID}-server"
APP_KEY="base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
APP_URL="https://speedtest.example.com"

cleanup() {
	docker rm -f "$SERVER" >/dev/null 2>&1 || true
	docker volume rm -f "$VOLUME" >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM

pass() {
	echo "PASS: $1"
}

fail() {
	echo "FAIL: $1" >&2
	exit 1
}

run_restricted() {
	docker run --rm \
		--network none \
		--read-only \
		--cap-drop ALL \
		--security-opt no-new-privileges \
		--tmpfs /tmp:rw,noexec,nosuid,size=64m \
		"$@"
}

# 1. User is 65532.
IMAGE_USER="$(docker image inspect --format '{{.Config.User}}' "$IMAGE")"
case "$IMAGE_USER" in
65532 | 65532:*) pass "image user is $IMAGE_USER" ;;
*) fail "image user is '$IMAGE_USER', expected 65532" ;;
esac

case "$(docker image inspect --format '{{json .Config.Env}}' "$IMAGE")" in
*'"SESSION_DRIVER=database"'*) pass "sessions are kept on the server" ;;
*) fail "SESSION_DRIVER is not database, so a signed-out cookie would still work" ;;
esac

# 2. Ookla CLI version is 1.2.0 (never run a speed test).
CLI_OUT="$(run_restricted --entrypoint /usr/local/bin/speedtest "$IMAGE" --version 2>&1)" ||
	fail "speedtest --version failed: $CLI_OUT"
case "$CLI_OUT" in
*"Speedtest by Ookla 1.2.0"*) pass "speedtest --version is 1.2.0" ;;
*) fail "unexpected speedtest --version output: $CLI_OUT" ;;
esac

# 3. No local secrets, databases, node_modules, or .git in the image.
EXPORT_CONTAINER="$(docker create --network none "$IMAGE")"
BAD_FILES="$(docker export "$EXPORT_CONTAINER" | tar -t | grep -E '(^|/)(\.env(\..*)?$|node_modules(/|$)|\.git(/|$)|.*\.sqlite([-.]|$))' || true)"
docker rm -f "$EXPORT_CONTAINER" >/dev/null 2>&1 || true
if [ -n "$BAD_FILES" ]; then
	fail "forbidden files found in image: $(echo "$BAD_FILES" | head -n 5 | tr '\n' ' ')"
fi
pass "no .env, *.sqlite, node_modules, or .git in image"

# 4. Missing APP_KEY refuses to start and names APP_KEY.
KEY_OUT=""
if KEY_OUT="$(run_restricted "$IMAGE" serve 2>&1)"; then
	fail "expected startup failure without APP_KEY, but exited 0"
fi
case "$KEY_OUT" in
*APP_KEY*) pass "missing APP_KEY rejected with message naming APP_KEY" ;;
*) fail "missing APP_KEY failed without naming APP_KEY: $KEY_OUT" ;;
esac

# 5. Unwritable /data fails migration and names the database.
RO_OUT=""
if RO_OUT="$(run_restricted -e "APP_KEY=$APP_KEY" "$IMAGE" migrate --force 2>&1)"; then
	fail "expected migrate to fail with read-only /data, but exited 0"
fi
case "$RO_OUT" in
*database* | *Database* | *DATABASE* | *sqlite*) pass "unwritable /data rejected: migration names database" ;;
*) fail "unwritable /data failed without naming database: $RO_OUT" ;;
esac

# 6. Prepare temporary volume and run migrate twice.
docker volume create "$VOLUME" >/dev/null
if ! MIGRATE1="$(run_restricted -v "$VOLUME:/data" -e "APP_KEY=$APP_KEY" "$IMAGE" migrate --force 2>&1)"; then
	fail "first migrate failed: $MIGRATE1"
fi
if ! MIGRATE2="$(run_restricted -v "$VOLUME:/data" -e "APP_KEY=$APP_KEY" "$IMAGE" migrate --force 2>&1)"; then
	fail "second migrate failed: $MIGRATE2"
fi
pass "migrate --force succeeded twice"

# 7. Start server with restricted flags.
docker run -d \
	--name "$SERVER" \
	--network none \
	--read-only \
	--cap-drop ALL \
	--security-opt no-new-privileges \
	--tmpfs /tmp:rw,noexec,nosuid,size=64m \
	-v "$VOLUME:/data" \
	-e "APP_KEY=$APP_KEY" \
	-e "APP_URL=$APP_URL" \
	"$IMAGE" serve >/dev/null

# 8. Probe /up, /login, and one built asset from a container sharing the server's network namespace.
docker run --rm \
	--network "container:$SERVER" \
	--read-only \
	--cap-drop ALL \
	--security-opt no-new-privileges \
	--tmpfs /tmp:rw,noexec,nosuid,size=32m \
	-e "PROBE_HOST=speedtest.example.com" \
	"$PROBE_IMAGE" node -e '
const http = require("node:http");

function req(path, host) {
  return new Promise((resolve, reject) => {
    const headers = host ? { Host: host } : {};
    const r = http.get({ hostname: "127.0.0.1", port: 8000, path, headers, timeout: 3000 }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (c) => { body += c; });
      res.on("end", () => resolve({ status: res.statusCode, body }));
    });
    r.on("error", reject);
    r.on("timeout", () => r.destroy(new Error("timeout")));
  });
}

async function waitForUp(deadlineMs) {
  const end = Date.now() + deadlineMs;
  let lastErr;
  while (Date.now() < end) {
    try {
      const res = await req("/up", "127.0.0.1");
      if (res.status === 200) return res;
      lastErr = new Error(`/up returned ${res.status}`);
    } catch (e) {
      lastErr = e;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw lastErr || new Error("timed out waiting for /up");
}

(async () => {
  await waitForUp(15000);
  console.log("PASS: /up answered 200 by address");

  const host = process.env.PROBE_HOST;
  const login = await req("/login", host);
  if (login.status !== 200) {
    throw new Error(`/login returned ${login.status}`);
  }
  console.log("PASS: /login answered 200");

  const match = login.body.match(/\/build\/assets\/[^"\x27\s>]+/);
  if (!match) {
    throw new Error("no /build/assets/* reference found in /login HTML");
  }
  const asset = await req(match[0], host);
  if (asset.status !== 200) {
    throw new Error(`asset ${match[0]} returned ${asset.status}`);
  }
  console.log(`PASS: asset ${match[0]} answered 200`);
})().catch((err) => {
  console.error("FAIL:", err.message);
  process.exit(1);
});
' || fail "HTTP probe checks failed"

# 9. Graceful stop within a few seconds with exit code 0.
START_TS="$(date +%s)"
docker stop -t 10 "$SERVER" >/dev/null
END_TS="$(date +%s)"
ELAPSED="$((END_TS - START_TS))"
EXIT_CODE="$(docker inspect --format '{{.State.ExitCode}}' "$SERVER")"
if [ "$EXIT_CODE" -ne 0 ]; then
	fail "server exited with code $EXIT_CODE instead of 0"
fi
if [ "$ELAPSED" -gt 10 ]; then
	fail "server took ${ELAPSED}s to stop"
fi
pass "server stopped gracefully in ${ELAPSED}s with exit code 0"
