# Proposal

## Why

Tests alternate between servers at different distances, so the charts mix them in one line. In the real history, ping jumps between 2 ms and 18 ms all day although each server is stable. The reader cannot tell a slow server from an unstable connection.

## What Changes

- Add a server filter to the dashboard, next to the time range. It applies to both charts and their averages.

Out of scope: filtering the history, comparing servers in one chart, filtering by several servers, and the tiles above the filter, which keep showing the latest test of any server.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `dashboard`: the charts can be limited to one server.

## Impact

`handlers/dashboard`, `resources/js/pages/Dashboard.tsx`, a new `Select` primitive, and `resources/js/lib/dashboard.ts`. No new dependencies and no schema change.
