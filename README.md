# Speedtest Monitor

Measures an internet connection on a schedule with the Ookla CLI and stores the results in SQLite. Built with [Laravel for Go](https://laravel.com/go/docs) and inspired by [Speedtest Tracker](https://github.com/alexjustesen/speedtest-tracker).

Decisions and their reasons are in [docs/adr](docs/adr/README.md).

## Status

Working: scheduled tests, one at a time, saved with their measurements or their error, and importing history from a Speedtest Tracker SQLite database.

Not built yet: login, dashboard, history, server selection and settings pages, retention, and production image. Until the settings page exists, the schedule is only stored in the `settings` table, and it is empty by default, so no test runs.

## Development

Requires Go 1.27 or later. With Docker instead of a local Go:

```shell
docker run --rm -v "$PWD":/app -w /app golang:1.27.5-trixie go test ./...
```

Copy `.env.example` to `.env`. The server also needs an `APP_KEY`: `base64:` followed by 32 random bytes in Base64.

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
