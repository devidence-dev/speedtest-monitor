# Proposal

## Why

The application measures and stores results, but there is no way to see them. The home page is still the framework's sample page.

## What Changes

- Replace the sample home page with a dashboard: the latest result, the next scheduled test, and two charts for the last 24 hours, week, or month.
- **Speed chart (Mbps):** download, upload, and the average of each.
- **Latency chart (ms):** ping, latency under load, and jitter. Only ping is visible at first.
- Let each series be turned off and on. The browser remembers the choice.
- Add a history page with every result, including failed tests and their errors.
- Refresh the dashboard by itself every minute.
- Follow the light or dark theme of the device and work on a phone.
- Look like liquid glass, in the style of Kodama, built from design tokens, primitives, and reusable components (ADR 0009). `mockup/` shows the result with invented data.
- Stop loading fonts from a third-party server, so opening the dashboard contacts no other site.

Out of scope: a theme switch, optical refraction, login, starting a test by hand, choosing servers, changing settings, deleting results, exporting, thresholds, and a custom date range. Actions that change something come with the login. Until then the application must not be reachable from outside the development machine.

## Capabilities

### New Capabilities

- `dashboard`: the current state of the connection and its evolution over a time range.
- `results-history`: the list of all recorded tests.

### Modified Capabilities

None.

## Impact

`routes/web.go`, new `handlers/dashboard` and `handlers/results`, `speedtest/schedule.go` (next scheduled time), `models/result.go` (server relationship), the pages and components under `resources/js`, `resources/css/app.css`, `resources/views/app.html`, `package.json`, `scripts/validate.sh`, a new `scripts/check-tokens.sh`, and `README.md`. `handlers/welcome` and its page are removed. One new dependency: `chart.js` (ADR 0003).
