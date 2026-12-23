# 0007. Execution and scheduling of tests

- Status: Accepted
- Date: 2026-12-23

## Context

Speedtest Tracker uses the official Ookla CLI and checks every minute whether a test is due. No protection against concurrent tests was found in its code, which compete for bandwidth and skew measurements. `laravel/go`'s scheduler evaluates cron expressions in UTC, and its documented production mode is a command run every minute.

## Decision

- Run the Ookla CLI with JSON output and a timeout.
- Periodically check the saved cron expression, evaluated in the configured timezone. The check is a `laravel/go` *tick* running inside the web process.
- Allow only one test at a time, whether scheduled or manual.
- If multiple servers are selected, pick one at random for each scheduled test. If none are selected, let the CLI choose.
- Save failures as results, with their error message.
- On startup, mark any tests left incomplete as failed.

## Consequences

- Changing the schedule or servers does not require a restart.
- If the application is down at the scheduled time, that test is skipped.
- A single process is enough, without cron or a worker. Verified on 2026-12-23: the tick runs inside `serve` and writes to SQLite.
- A tick's interval is not aligned to the minute. The check must calculate whether a scheduled time occurred since the previous check, so a test is neither skipped nor repeated.
