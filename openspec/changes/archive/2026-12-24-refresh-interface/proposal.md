# Proposal

## Why

The pages are plain. The dashboard repeats its values in four tiles and a text line, the history has no way to find a day, and settings put every control in one list. The owner wants a clearer layout, a visible account menu, a theme choice, and motion that explains changes without slowing the reader down.

## What Changes

- One "Latest test" panel replaces the tiles and the text line. Administrators start a test from it.
- The chart controls share one row: the server buttons on the left, the range on the right.
- The history gets a "Filter by date" field. It accepts dates such as `23 dec 2026` or `december 2026`.
- Settings put each section's title beside its controls. The server search lists the servers already in the history first, then Ookla's list.
- The navigation and the account menu sit in one persistent bar. The account panel holds the username, the role, and "Sign out".
- The tooltip of the charts is glass like the lists, with one figure per line and its average below.
- "Sign in" and "Sign out" are solid buttons, so they stand out.
- A theme switch offers Auto, Light, and Dark. Auto is the default.
- Motion: sections enter in turn, values count, charts reveal, and panels fade. Refreshes do not replay any of it. Less motion turns all of it off.
- The motion library `motion` 15.0.3 is added. See ADR 0012.

## Out of scope

- Date ranges between two dates, and a calendar.
- Filters other than the date.
- Any change to the schedule, the retention rules, the test runner, or the stored data.
- Any new server behavior beyond the date filter and the picker's history group.

## Capabilities

### New Capabilities

- `appearance`: the theme choice and the motion rules.

### Modified Capabilities

- `dashboard`: the latest test panel and the tooltip of the charts.
- `results-history`: the date filter.
- `administration`: the server picker and the save rule.
- `access-control`: the account panel replaces the always-visible sign-out row.
- `manual-testing`: the start control sits next to the latest test.

## Impact

`resources/js` (layout, pages, components, `lib/theme.ts`, `lib/motion.ts`), `resources/css/tokens.css`, `resources/views/app.html`, and `handlers/results`. One new dependency, `motion`, pinned to 15.0.3. No schema change.
