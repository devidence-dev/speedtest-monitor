# Proposal

## Why

A Speedtest Tracker instance holds the only history of this connection, and it deletes results older than 30 days. The history has to move to Speedtest Monitor before that instance is retired.

## What Changes

- Add a console command that imports the results of a Speedtest Tracker SQLite database:
  `results:import --timezone=America/Guayaquil /path/to/database.sqlite`
- Import completed and failed tests, with their original date, trigger, server, measurements, and original JSON.
- Allow running it again: results already imported are left alone, and only new ones are added.
- Report how many results were imported, already present, and skipped.

Out of scope: an import page, scheduled or continuous import, users, settings, notifications, and databases other than SQLite.

## Capabilities

### New Capabilities

- `tracker-import`: importing the test history of a Speedtest Tracker database.

### Modified Capabilities

- `scheduled-testing`: latencies that the CLI leaves out or reports with an impossible value are recorded as unknown. The real history holds both cases.

## Impact

New `importer` and `commands` packages, `bootstrap/app.go`, and `speedtest` (its CLI output parser becomes reusable). `README.md` documents the command. No new dependencies and no schema changes: `results.imported_id` already exists.
