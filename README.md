# Speedtest Monitor

Measures an internet connection on a schedule with the Ookla CLI and stores the results in SQLite. Built with [Laravel for Go](https://laravel.com/go/docs) and inspired by [Speedtest Tracker](https://github.com/alexjustesen/speedtest-tracker).

Decisions and their reasons are in [docs/adr](docs/adr/README.md).

## Status

Working: Authelia OIDC login with group-based roles (`admin` / `user`), scheduled and manual tests, one at a time, saved with their measurements or their error, importing history from a Speedtest Tracker SQLite database, the dashboard (`/`), the paginated results history (`/results`) with a date filter, and the administration settings page (`/settings`).

The theme follows the device, and the switch in the bar sets light or dark for that browser.

## Administration

Administrators (`admin` role) can configure the application from the **Settings** page (`/settings`):

- **Servers:** select up to 10 servers from history or by searching Ookla's list by city or provider. With no server selected, Ookla chooses the server for each test.
- **Schedule:** turn automatic tests off, choose a common interval, or enter a five-field cron expression together with a time zone. Changes take effect without a restart. The panel shows the next three runs, test count, and estimated 30-day traffic for the saved schedule.
- **Retention:** keep every result (the default) or delete finished results older than 1 to 3650 days within an hour. When saving a policy that would delete existing results, the server asks for explicit confirmation with the exact count.

Administrators can also start a test on demand with **Test now** on the dashboard (with a server selector when two or more servers are selected). The dashboard polls every 3 seconds while a test is running and every 60 seconds otherwise.

Viewers (`user` role) see no link to settings and no button to start a test, and the server refuses every administrative route with 403.

## Authentication

Every page requires a login through Authelia. There are no local passwords. Configure these variables in `.env`:

```ini
AUTHELIA_URL=https://auth.example.com
AUTHELIA_CLIENT_ID=speedtest-monitor
AUTHELIA_CLIENT_SECRET=
AUTHELIA_ADMIN_GROUP=speedtest-admins
```

Members of `AUTHELIA_ADMIN_GROUP` (default `speedtest-admins`) receive the `admin` role at login; everyone else receives `user`. In production, `AUTHELIA_URL` must use `https://`, and set `SESSION_SECURE_COOKIE=true` and `APP_URL`. Sessions end after 2 hours idle and 12 hours after login regardless of activity.

Register the client in Authelia:

```yaml
- client_id: speedtest-monitor
  client_name: Speedtest Monitor
  client_secret: '<hashed secret>'
  public: false
  authorization_policy: two_factor
  require_pkce: true
  pkce_challenge_method: S256
  redirect_uris:
    - https://speedtest.example.com/auth/authelia/callback
  scopes:
    - openid
    - profile
    - groups
  grant_types:
    - authorization_code
  response_types:
    - code
  token_endpoint_auth_method: client_secret_post
  userinfo_signed_response_alg: none
  consent_mode: implicit
```

For local development, add `http://localhost:8000/auth/authelia/callback` to `redirect_uris` and set `AUTHELIA_URL`, `AUTHELIA_CLIENT_ID`, and `AUTHELIA_CLIENT_SECRET` in `.env` (`http://` is allowed when `APP_ENV` is not `production`).

Generate the client secret and its digest together with Authelia's generator, using the `rfc3986` charset:

```shell
docker run --rm authelia/authelia:4.39.28 authelia crypto hash generate pbkdf2 --variant sha512 --random --random.length 72 --random.charset rfc3986
```

## Production Image

The `Dockerfile` builds a static `linux/amd64` image on `gcr.io/distroless/static-debian13` containing the Go binary (`/app/speedtest-monitor`), the compiled frontend (`/app/public`), and the official Ookla CLI 1.2.0 (`/usr/local/bin/speedtest`, verified by SHA-256 during the build). It runs as non-root user `65532` with a read-only root filesystem, writing only to `/data` and `/tmp`.

Because the image bundles the Ookla CLI, the published package must remain **private** (see [ADR 0011](docs/adr/0011-production-image.md)).

Verify a built image offline with:

```shell
docker build -t speedtest-monitor:check .
sh scripts/check-image.sh speedtest-monitor:check
```

Bring the SQLite database up to the current migration before serving:

```shell
docker run --rm -v /path/to/data:/data -e APP_KEY="base64:..." ghcr.io/devidence-dev/speedtest-monitor:<version> migrate --force
```

`HOME` is set to `/tmp` because the Ookla CLI accepts its license with flags on every run, so nothing under `$HOME/.config/ookla/` needs to persist between runs or containers.

### Production Settings

| Variable | Required | Image default | Notes |
| --- | --- | --- | --- |
| `APP_ENV` | no | `production` | When unset, the application treats the environment as `production`. |
| `APP_KEY` | yes | none | `base64:` followed by 32 random bytes in Base64. Startup fails in production if missing. |
| `APP_URL` | yes | none | Public HTTPS URL, e.g. `https://speedtest.example.com`. Non-matching hosts receive `400` (except `/up`). |
| `APP_DEBUG` | no | `false` | Keep `false` in production so error pages do not expose internal details. |
| `APP_BASE_PATH` | no | `/app` | Directory containing `public/`. |
| `SERVER_HOST` | no | `0.0.0.0` | Listen on all interfaces inside the container. |
| `SERVER_SHUTDOWN_TIMEOUT` | no | framework default | Set to `45` so an in-progress test can finish during a stop or rollout. |
| `DATABASE_URL` | no | `sqlite:/data/database.sqlite` | Points to the writable `/data` volume. |
| `SESSION_DRIVER` | no | `database` | Keep it: with the framework's default, `cookie`, a copied cookie still works after signing out. |
| `SESSION_SECURE_COOKIE` | recommended | automatic | Set to `true` in production behind HTTPS. |
| `TRUSTED_PROXIES` | no | empty (trust none) | Comma-separated proxy IPs or CIDR networks (e.g. `10.42.0.0/16`). Invalid entries and `*` stop startup. |
| `HOME` | no | `/tmp` | Writable temporary folder for the Ookla CLI. |
| `LOG_CHANNEL` | no | `stderr` | Write logs to stderr for container collection. |
| `AUTHELIA_URL` | yes | none | Must use `https://` in production, e.g. `https://auth.example.com`. |
| `AUTHELIA_CLIENT_ID` | yes | none | OIDC client ID registered in Authelia. |
| `AUTHELIA_CLIENT_SECRET` | yes | none | Plain secret matching the digest in Authelia. |
| `AUTHELIA_ADMIN_GROUP` | no | `speedtest-admins` | Authelia group mapped to the `admin` role. |

## Development

Go 1.27 and Node.js 26 run in Docker, so nothing has to be installed. Copy `.env.example` to `.env`, set `APP_KEY` to `base64:` followed by 32 random bytes in Base64, and configure the Authelia settings above.

Build the frontend, then create the database and start the server at http://localhost:8000. Use that address and not `127.0.0.1`, because the login returns to `APP_URL`:

```shell
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/app -w /app node:26.15.1-trixie \
  sh -c 'npm ci --ignore-scripts && npm run build'

docker run --rm -it -u "$(id -u):$(id -g)" -e HOME=/tmp -e GOCACHE=/cache/go-build -e GOMODCACHE=/cache/go-mod \
  -e SERVER_HOST=0.0.0.0 -p 127.0.0.1:8000:8000 -v "$HOME/.cache":/cache -v "$PWD":/app -w /app golang:1.27.5-trixie \
  sh -c 'go run -buildvcs=false . migrate && go run -buildvcs=false .'
```

`scripts/validate.sh` runs every check. It needs [dev-gate](https://github.com/devidence-dev/dev-gate).

## Importing from Speedtest Tracker

Import the results of an existing Speedtest Tracker SQLite database (it is opened read-only and never modified):

```shell
laravel results:import --timezone=America/Guayaquil /path/to/database.sqlite
```

`--timezone` is required and cannot be `Local`, because the source stores local timestamps without a zone. Run the command again safely to import only new results.

When running in Docker, mount the source file read-only:

```shell
docker run --rm -v /path/to/database.sqlite:/import/database.sqlite:ro ... results:import --timezone=America/Guayaquil /import/database.sqlite
```
