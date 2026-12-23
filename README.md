# Speedtest Monitor

Measures an internet connection on a schedule with the Ookla CLI and stores the results in SQLite. Built with [Laravel for Go](https://laravel.com/go/docs) and inspired by [Speedtest Tracker](https://github.com/alexjustesen/speedtest-tracker).

Decisions and their reasons are in [docs/adr](docs/adr/README.md).

## Status

Working: scheduled tests, one at a time, saved with their measurements or their error, importing history from a Speedtest Tracker SQLite database, the dashboard (`/`), and the paginated results history (`/results`).

Not built yet: login, server selection and settings pages, retention, and production image. Until the settings page exists, the schedule is only stored in the `settings` table, and it is empty by default, so no test runs.

## Development

Go 1.27 and Node.js 24 run in Docker, so nothing has to be installed. Copy `.env.example` to `.env` and set `APP_KEY` to `base64:` followed by 32 random bytes in Base64.

Build the frontend, then create the database and start the server at http://127.0.0.1:8000:

```shell
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/app -w /app node:24-trixie \
  sh -c 'npm ci --ignore-scripts && npm run build'

docker run --rm -it -u "$(id -u):$(id -g)" -e HOME=/tmp -e GOCACHE=/cache/go-build -e GOMODCACHE=/cache/go-mod \
  -e SERVER_HOST=0.0.0.0 -p 127.0.0.1:8000:8000 -v "$HOME/.cache":/cache -v "$PWD":/app -w /app golang:1.27.5-trixie \
  sh -c 'go run -buildvcs=false . migrate && go run -buildvcs=false .'
```

There is no login yet: keep the server on `127.0.0.1`.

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
