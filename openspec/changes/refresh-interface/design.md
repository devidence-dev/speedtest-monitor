# Design

## Context

The pages use one glass recipe (ADR 0009). Each page mounts its own `AppLayout`, so the navigation cannot move between pages. The dashboard has four tiles and a text line for the latest test. The history cannot filter, and the settings list every control at once. Motion is a new dependency (ADR 0012).

The Inertia installed is 3.11 (`@inertiajs/react`). Before coding, the implementer checks `node_modules/@inertiajs/react/types` for the layout API: a `layout` property on the page component, or the `layout` callback of `createInertiaApp`. The chosen form must keep one `AppLayout` instance across pages.

## Decisions

### Layout

- `AppLayout` is a persistent layout for Dashboard, History, and Settings. It reads the current section from the page address (`usePage().url`). Login and Error use no layout.
- The `status` prop goes away. The "Next test" text moves into the latest test panel.
- The bar holds the brand, the navigation (a `SegmentedControl` with a sliding thumb), the theme switch, and the account button. On a phone, the navigation takes a second row.
- The account button shows the first letter of the username. It opens a `Popover` with the username, the "Admin" badge for administrators, and "Sign out". It closes on Escape, on a click outside, and when the page changes. Escape returns focus to the button.

### Theme

- Stored under `speedtest.theme` as one of `auto`, `light`, `dark`. Auto is the default. Missing, unreadable, or other values mean Auto. Storage errors mean Auto.
- Auto sets no attribute, so `:root { color-scheme: light dark }` follows the device. Light and Dark set `data-theme` on `<html>`, and `tokens.css` sets `color-scheme` to match. Colors stay in the `light-dark()` tokens.
- A small inline script in `resources/views/app.html` reads the stored value and sets `data-theme` before the first paint. Its logic is the same as `lib/theme.ts`, which is tested. Keep the two in step.
- Charts read their colors when they draw. They redraw when the switch changes the theme and when the device changes its scheme while the theme is Auto.
- A theme change uses `document.startViewTransition` when the API exists and the device does not ask for less motion. Otherwise the theme changes at once.

### Motion

- `resources/js/lib/motion.ts` holds every Motion duration, easing, and stagger. Components import `m` from `motion/react-m` and `LazyMotion` features from `motion/react`.
- `MotionConfig reducedMotion="user"` disables transform and layout motion. It does not disable opacity, clip-path, number counting, or the theme fade. Those check `useReducedMotion()` themselves and show the final state at once.
- Entrance: sections of a page rise and fade in turn. They run when the page mounts. A refresh keeps the component mounted, so it does not run again.
- Chart reveal: a wrapper around each chart has a clip-path that opens from left to right. The wrapper's `key` is the range, so a range change replays it and a refresh does not. `LineChart` keeps `animation: false`.
- Latest test: while a test runs, a thin line sweeps the panel and the dot pulses. The text "Test running" carries the status without the motion.
- Count: a headline value counts from the old value to the new one when a test ends. It shows the final value at once when the device asks for less motion.
- Popovers fade and scale. Server rows and filter chips enter and leave with `AnimatePresence`.

### Dashboard

- The "Latest test" panel holds the heading, chips for the date, the server, and "Next test 19:00" (or that a test is running, or that no test is scheduled), the four values separated by hairlines, and for administrators the server selector and "Test now".
- "Test now" uses the solid accent color (`tone="primary"` on `Button`). It is the only primary button of the page.
- With no completed test, administrators still see the button, and everyone sees what happens next.
- Start errors stay next to the button.
- Below the panel, one row: the server buttons in a group labelled "Servers" on the left, the range on the right. The limit text for more than three servers stays.

### History

- The "Filter by date" field sends `GET /results?date=<text>` 300 ms after the last key. The text is trimmed and truncated to 50 characters.
- The Go handler parses the date, because the list is paged on the server and dates belong to the configured time zone. The parser lives in `handlers/results` as a pure function with tests. A month name matches by its beginning, from three letters on.
- A day is the range from local midnight to the next local midnight in the configured zone, built with `time.Date`, so days with a clock change are correct. A month is the range from its first day to the first day of the next month.
- Props: `date` (the trimmed text) and `dateLabel` (string or null), next to `results` and `timezone`. No schema change.
- Typing starts again at page 1 and replaces the browser history entry (`router.get` with `replace: true`).

### Settings

- Each section has its title and description in a column on the left and its controls in a panel on the right. On a phone the title goes above.
- Servers: the field "Add a server" sits above the selected servers only, with "2 of 10 selected" and Remove. The candidates appear in a panel under the field while the field is in use. The history group is filtered in the browser from the `servers` prop. Ookla's list comes from the existing `search` parameter and the `listedServers` prop, with the same 300 ms delay. Empty text shows "Near you".
- The field is a combobox: `role="combobox"`, arrow keys move an active option, Enter chooses, Escape closes, and the active option is visible. Selected options are marked and not selectable. At ten servers the options cannot be chosen, and the panel says why.
- Loading, an unavailable Ookla list, and no matches are said inside the panel. The history group still works when Ookla does not answer.
- The search updates the URL with `replace: true`.
- Schedule and Retention keep their behavior. The saved schedule summary becomes a compact strip. The policy becomes two buttons. Save is the primary button, enabled only when something changed.

### Primitives and tokens

- `Button` gets `tone="primary"`, solid accent with `--on-accent` text.
- `Badge` is extended, so no `Chip` is added.
- New: `Popover`, `ThemeSwitch`, `AnimatedNumber`. `SegmentedControl` gets a button variant.
- New tokens, each with both themes in one `light-dark()`: `--on-accent`, `--glass-popover` (opaque enough to read over content), and `--glass-well`.
- No sixth text size, fourth radius, or fourth shadow. Text contrast is at least 4.5:1 in both themes.

## Alternatives

- **One layout per page (today):** simple, but the navigation thumb cannot slide between pages. Rejected by the owner's goal.
- **Theme as a class on `<body>`:** works, but `color-scheme` must follow it too. `data-theme` on `<html>` sets it in one place, and the inline script runs before `<body>` exists.
- **Chart reveal through Chart.js animation:** `LineChart` destroys and redraws on every refresh, so each minute would replay the reveal. Rejected. Clip-path on a keyed wrapper runs only on mount or range change.
- **Date parsing in the browser:** the list is paged on the server, so the browser cannot filter the full list, and the browser's time zone may differ from the configured one. Rejected.
- **Candidate list always visible in settings:** clutters the page with up to hundreds of servers. Rejected; the panel opens only while the field is in use.
- **Native `<dialog>` for the account panel:** works, but its look and placement are harder to match to the glass bar. Rejected.
- **Full `motion` import instead of `LazyMotion`:** a larger bundle with no gain. Rejected (ADR 0012).

## Risks / Trade-offs

- [Two sets of motion durations: `motion.ts` and `tokens.css`] → Each file names what it owns. Review checks that no duration appears twice.
- [The inline theme script and `lib/theme.ts` can drift] → Tests run on `lib/theme.ts`; a test reads the script text from `app.html` and checks it uses the same key and values.
- [Translucent popovers over charts] → `--glass-popover` is opaque enough for text. Checked in the browser review.
- [A `motion.` element in place of `m.` breaks strict `LazyMotion`] → Strict mode throws in development. The review checks imports, and task 2.2 checks the build size.
