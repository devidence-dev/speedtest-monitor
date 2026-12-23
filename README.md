# Speedtest Monitor

Measures an internet connection on a schedule with the Ookla CLI and stores the results in SQLite. Built with [Laravel for Go](https://laravel.com/go/docs) and inspired by [Speedtest Tracker](https://github.com/alexjustesen/speedtest-tracker).

Decisions and their reasons are in [docs/adr](docs/adr/README.md).

## Status

Working: Authelia OIDC login with group-based roles (`admin` / `user`), scheduled and manual tests, one at a time, saved with their measurements or their error, importing history from a Speedtest Tracker SQLite database, the dashboard (`/`), the paginated results history (`/results`), and the administration settings page (`/settings`).

Not built yet: production image.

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

## Development

Go 1.27 and Node.js 24 run in Docker, so nothing has to be installed. Copy `.env.example` to `.env`, set `APP_KEY` to `base64:` followed by 32 random bytes in Base64, and configure the Authelia settings above.

Build the frontend, then create the database and start the server at http://localhost:8000. Use that address and not `127.0.0.1`, because the login returns to `APP_URL`:

```shell
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/app -w /app node:24-trixie \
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
