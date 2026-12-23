# Proposal

## Why

The server filter shows one server at a time, so comparing two means switching back and forth, and "All servers" still mixes them in one line. The owner wants to see the servers over each other and turn them off.

## What Changes

- Draw a separate line, and a separate average, for each server. Tests of different servers are never joined in one line.
- Replace the filter with one button per server that turns its lines off and on. The browser remembers the choice.
- Keep the color for what is measured, and use its tone for the server: up to three servers at once. Name the server at the end of its line and in the tooltip.
- The page address no longer holds a server.

Out of scope: more than three servers at once, a line for all servers together, and filtering the history.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `dashboard`: the charts show servers side by side instead of filtering by one.

## Impact

`handlers/dashboard`, `resources/js/pages/Dashboard.tsx`, `resources/js/components/LineChart.tsx`, `resources/js/lib`, and `resources/css/tokens.css`, whose three series colors become nine tones. The `Select` primitive is removed, because nothing else uses it. No new dependencies and no schema change.
