# 0001. Scope of the first version

- Status: Accepted
- Date: 2026-12-23

## Context

Speedtest Tracker solves the problem, but it includes many features that are not used here. This project borrows its ideas and keeps only what is needed to measure and view connection speed.

## Decision

The first version includes:

- Scheduled tests and a button to run a manual test.
- Server selection from the interface.
- Dashboard with the latest result, the next scheduled test, and 24-hour, week, and month ranges.
- Two charts with series that can be toggled off:
  - Speed, in Mbps: download, upload, and their averages.
  - Latency, in ms: ping, jitter, and latency under load. Initially only ping is shown.
- Paginated results history.
- Login with Authelia and two roles.
- Importing history from Speedtest Tracker.
- Configurable retention of results. By default, everything is kept.

Deferred for later: speed thresholds, blocked servers, and CSV export.

Out of scope: notifications, InfluxDB, Prometheus, webhooks, REST API with tokens, translations, comments, and new version alerts.

## Consequences

- Speed and latency go in separate charts because they use different units. A single chart would need two axes and would be hard to read.
- Without a REST API, other tools cannot query the results.
