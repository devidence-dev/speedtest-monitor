# 0005. New SQLite schema and importer

- Status: Accepted
- Date: 2026-12-23

## Context

Speedtest Tracker stores jitter, latencies, server, and errors inside a JSON column, has no index by date, and does not enable WAL mode. There is an existing instance in use with history we want to keep.

## Decision

Use SQLite with these tables. The framework's driver already enables WAL mode and foreign keys.

| Table | Content |
|---|---|
| `results` | Date, status, trigger source (scheduled or manual), server, speeds, bytes, ping, jitter, latencies, packet loss, error, and original JSON |
| `servers` | Ookla ID, name, location, and whether it is selected |
| `settings` | Cron expression, timezone, and retention days |
| `users` | Username, role, and Authelia `sub` |

Data rules:

- Dates are stored in UTC.
- Speeds are stored in bits per second. Speedtest Tracker uses bytes per second, so the importer multiplies by 8.
- `results` has an index by date.
- The original JSON is preserved so more metrics can be displayed in the future.
- By default, no result is ever deleted. An `admin` can set the retention days from the interface. Once set, older results are deleted automatically, including imported ones.

The importer is a command that:

- Opens the source database in read-only mode.
- Converts `created_at` from the source instance's timezone to UTC. In the reviewed instance, the column is in local time.
- Stores the original ID with a unique constraint, so the import can be re-run without duplicates.
- Also imports failed tests, which do not have speeds.

## Consequences

- The importer requires the source timezone as a parameter. An incorrect value shifts the entire history.
- Only what exists in the source on the day of the switch is imported. Its 30-day retention is not modified.
- SQLite limits deployment to a single replica.
- With one test per hour and no retention limit, the database grows by about 15 MB per year.
- The original JSON contains the public IP, the internal IP, and the MAC address. The database and its backups must be treated as private data.
