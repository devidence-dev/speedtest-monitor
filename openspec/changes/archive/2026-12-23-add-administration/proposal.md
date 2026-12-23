# Proposal

## Why

The schedule, the servers, and the retention exist only as rows in the database, and there is no way to start a test. The owner needs to run the application from its own pages, without touching the database.

## What Changes

- Add a settings page for administrators:
  - **Servers:** the selected servers, and a search in Ookla's list by city or provider to add more.
  - **Schedule:** common intervals or a cron expression, the time zone, the next three tests, and how much traffic a month of them would use.
  - **Retention:** keep everything, or delete results after a number of days, with a confirmation that says how many are deleted now.
- Add a "Test now" button for administrators to the dashboard, with a choice of server.
- Refresh the dashboard every few seconds while a test runs.
- Refuse every one of these actions to people who are not administrators.

Out of scope: deleting single results, starting a test on a server that is not selected, several schedules, thresholds, blocked servers, a log of who changed what, and managing users.

## Capabilities

### New Capabilities

- `administration`: who may change the application's settings, and the settings for servers, schedule, and retention.
- `manual-testing`: starting a test by hand.

### Modified Capabilities

- `dashboard`: refreshes faster while a test runs.

## Impact

New `handlers/settings` packages, `handlers/tests`, `policies`, and an `ookla` server list; `speedtest` (starting a test without waiting for it, deleting old results), `routes/web.go`, the scheduler tick, a settings page with new form primitives, the dashboard, and ADR 0010. The server contacts `www.speedtest.net` when an administrator opens the settings or searches. No new dependencies and no schema change.
