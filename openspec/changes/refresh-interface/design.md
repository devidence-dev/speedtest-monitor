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
- Chart lines: each line is traced from left to right with a bright tip, like a pen: 1.1 s per line with a sine ease, 160 ms after the one before, averages last and without a tip. A Chart.js plugin clips the drawing of each dataset at its progress and draws the tip at the point of the curve there. The progress comes from the time when the line first appeared, kept by line key, so a redraw in the middle continues it and a refresh does not replay it. A new range starts all lines again, a new key starts only its own line. `LineChart` keeps `animation: false`.
- Latest test: while a test runs, a thin line sweeps the panel and the dot pulses. The text "Test running" carries the status without the motion.
- Count: a headline value counts from the old value to the new one when a test ends. It shows the final value at once when the device asks for less motion.
- Popovers fade and scale. Server rows and filter chips enter and leave with `AnimatePresence`.

### Dashboard

- The "Latest test" panel holds the heading, chips for the date, the server, and "Next test 19:00" (or that a test is running, or that no test is scheduled), the four values separated by hairlines, and for administrators the server selector and "Test now".
- "Test now" uses the solid accent color (`tone="primary"` on `Button`). It is the only primary button of the page.
- With no completed test, administrators still see the button, and everyone sees what happens next.
- Start errors stay next to the button.
- Below the panel, one row: the server buttons in a group labelled "Servers" on the left, the range on the right. The limit text for more than three servers stays.

### Chart tooltip

- Chart.js paints its tooltip inside the canvas, where nothing can be blurred, and with its own square samples. So the tooltip becomes an element over the canvas: `plugins.tooltip.enabled: false` with an `external` handler that hands the active points to React state. The pointed moment is the nearest test: the extra points that averages have at both ends of the range do not count, so an interaction mode of its own (`nearestTest`) replaces `nearest`.
- `lib/tooltip.ts` holds the pure parts, with tests: grouping the points and placing the box. `components/ChartTooltip.tsx` draws the result with `.glass-popover`.
- Groups: one per server, in the order of the lines. Columns: one per hue inside a group. The solid line gives the name and the figure (`--size-heading`). The dashed line of the same hue goes below as "Avg. 1,374" or "Jitter 0.4" (`--size-caption`), so each dashed definition gets a short name. A dashed line without its solid one becomes the figure, under its full name.
- With one group, the server stands at the right of the date. With several, the heading has only the date, and each group starts with its server.
- The sample of each column is the line of the legend: solid or dashed, in the color of the line. The legend and the tooltip share one component for it.
- Place: at the side of the crosshair with more room, 16px away, centered in height. It is then moved to stay inside the width of the chart. When the box fits on neither side of the crosshair (a phone), it stands above the plot instead (`.chart-tooltip-top`), over the legend, so it never covers the lines. Columns wrap when the chart is narrower than they are.
- It slides between points with `--motion-quick`, which is 0 with less motion. It takes no pointer events and is hidden from screen readers, as the painted one was.
- The crosshair takes the accent color and fades at both ends. The pointed test gets the halo of the reveal tip.
- A redraw of the chart (refresh, theme, range) clears the tooltip.
- The owner chose two big figures over a list of rows on 2026-12-24.

### Account panel and session buttons

- The panel is 18rem wide. A round avatar with the first letter uses the recipe of the primary button and has a soft light behind it. The username has a line of its own, and "Admin" stands below it with a shield, in the accent color. A hairline separates "Sign out", which has an icon.
- `Button` gets `tone="contrast"` for "Sign out": white with dark text in the dark theme, and the fill of the primary button in the light one. It is one tone with `light-dark()` tokens, so no component asks for the theme. The owner chose it on 2026-12-24.
- `ButtonLink` gets `tone="primary"` for "Sign in with Authelia", with the two small lights of "Test now" behind it.
- With less transparency or more contrast, the light behind the avatar goes away and the buttons are opaque.

### History

- The "Filter by date" field sends `GET /results?date=<text>` 300 ms after the last key. The text is trimmed and truncated to 50 characters.
- The Go handler parses the date, because the list is paged on the server and dates belong to the configured time zone. The parser lives in `handlers/results` as a pure function with tests. A month name matches by its beginning, from three letters on.
- A day is the range from local midnight to the next local midnight in the configured zone, built with `time.Date`, so days with a clock change are correct. A month is the range from its first day to the first day of the next month.
- Props: `date` (the trimmed text) and `dateLabel` (string or null), next to `results` and `timezone`. No schema change.
- Typing starts again at page 1 and replaces the browser history entry (`router.get` with `replace: true`).

- The table drops the status and trigger columns, the repeated date, and the header strip. "Completed" was the loudest thing of each row and almost never changed, while a drop to 76 Mbps looked like any other row.
- One `<table>` per day, each with the same fixed column widths: Time 18 %, Server 17 %, Download 21 %, Upload 20 %, Ping, Jitter, and Loss 8 % each. The first header cell is the day. All of them share one horizontal scroll box, with a minimum table width of 1000px.
- The text of the first and last columns lines up with the title and the date field. Row lines are as wide as the text. The hover fill reaches 12px further on both sides.
- Rows are 52px high. The figure uses `--size-heading` and the unit `--size-caption`. The bar is up to 84px wide and 5px high, on `--glass-well`, and fades from 22 % of its color to the full `--series-download-1` or `--series-upload-1`.
- No rule says which test is slow. The bar shows it, so nothing has to be configured. On a page where every test is slow, every bar is long: the figure says it.
- The title and the number of tests share one line.
- The owner chose this table in the design canvas on 2026-12-23, over one without bars and one with a chart per day.

### Settings

- Each section has its title and description in a column on the left and its controls in a panel on the right. On a phone the title goes above.
- Servers: the field "Add a server" sits above the selected servers only, with "2 of 10 selected" and Remove. The candidates appear in a panel under the field while the field is in use. The history group is filtered in the browser from the `servers` prop. Ookla's list comes from the existing `search` parameter and the `listedServers` prop, with the same 300 ms delay. Empty text shows "Near you".
- The field is a combobox: `role="combobox"`, arrow keys move an active option, Enter chooses, Escape closes, and the active option is visible. Selected options are marked and not selectable. At ten servers the options cannot be chosen, and the panel says why.
- Loading, an unavailable Ookla list, and no matches are said inside the panel. The history group still works when Ookla does not answer.
- The search updates the URL with `replace: true`.
- Schedule and Retention keep their behavior. The saved schedule summary becomes a compact strip. The policy becomes two buttons. Save is the primary button, enabled only when something changed.

### Primitives and tokens

- `Button` gets `tone="primary"`: the `--primary` fill with `--primary-ink` text.
- `Badge` is extended, so no `Chip` is added.
- New: `Popover`, `ThemeSwitch`, `AnimatedNumber`. `SegmentedControl` gets a button variant.
- New tokens, each with both themes in one `light-dark()`: `--glass-popover` (opaque enough to read over content) and `--glass-well`.
- Glass follows Moji's shader where CSS can: a rim lit along one diagonal (two inset shadows, strong at the top left, weaker at the bottom right), a soft gloss on the bevel, and stronger color behind the veil. Refraction is left out: only Chromium can bend a backdrop with an SVG filter.
- The blur of `.glass` sits on a pseudo-element. An element with `backdrop-filter` is the backdrop root of its children, so a list inside a panel could not blur what lies outside that panel.
- The owner approved the look in a mockup on 2026-12-23. Its values are the source for `tokens.css`.
- Dark theme: the ground of today with its cyan and blue lights, deep navy panels, and a silver rim. The first panels were a neutral near-black under a white sheen, and the owner found them grey, so the fill and the sheen are blue. Controls have a rim of their own, much weaker, so that they never look white.
- Light theme: broad blue bands with soft edges, and more translucent white panels. `saturate` is 1.12 here and 1.9 in the dark theme, because more turns the blue into neon.
- Lights: 6 to 10 radial gradients on one layer behind the content, in three hues, one per cell of a 3 by 4 grid at a random place in it. They are chosen once per load and do not move, so they cost no animation frames. Their strength is limited by the contrast of the text over them.
- Series and server buttons take the color of their line: tinted glass with a colored edge in the dark theme, a soft tint without an edge and colored text in the light one. One color for all was tried in turquoise and in blue, and fought with the color of the series.
- "Test now" and the Save buttons are panes of tinted glass whose edge glows in their own hue, without a bevel. "Test now" has two small lights behind it.
- Danger buttons follow the same recipe in red. `tone="danger"` is always solid and is only for "Delete and save". `tone="danger-quiet"` is for "Remove": up to ten solid red buttons in a list would compete with Save.
- In the light theme, `--glass-danger` is white glass. The pink fill was almost opaque, so nothing showed through it, and the owner rejected it. Red stays in the text, the icon, and the edge (`--danger-rim`).
- The navigation has no container, only a mark on the current page, and one icon per page.
- Status: completed tests are turquoise (`--success`), as in the owner's dependency report. All server dots share one green.
- Light series palette, checked per chart on the blue panel: the tones of a color differ by at least 15 for normal vision and 11 with color blindness. The third tone has a contrast under 3:1, so it relies on the name at the end of the line and the tooltip.
- No sixth text size, fourth radius, or fourth elevation shadow. The glow of the primary button and that of the danger button have their own two each (ADR 0009). Text contrast is at least 4.5:1 in both themes.

## Alternatives

- **One layout per page (today):** simple, but the navigation thumb cannot slide between pages. Rejected by the owner's goal.
- **Theme as a class on `<body>`:** works, but `color-scheme` must follow it too. `data-theme` on `<html>` sets it in one place, and the inline script runs before `<body>` exists.
- **One clip-path that uncovers the whole chart:** built first, and rejected by the owner: it looks like a curtain. Lines that rise from the axis were built next, and rejected too.
- **Chart reveal through Chart.js animation:** `LineChart` destroys and redraws on every refresh, so each minute would replay the reveal. Rejected.
- **Date parsing in the browser:** the list is paged on the server, so the browser cannot filter the full list, and the browser's time zone may differ from the configured one. Rejected.
- **Candidate list always visible in settings:** clutters the page with up to hundreds of servers. Rejected; the panel opens only while the field is in use.
- **A styled Chart.js tooltip:** the canvas cannot blur what is under it, so it would stay flat. Rejected.
- **Quiet red or blue "Sign out" in both themes:** drawn in the design canvas. The owner chose white in the dark theme and blue in the light one.
- **Native `<dialog>` for the account panel:** works, but its look and placement are harder to match to the glass bar. Rejected.
- **Full `motion` import instead of `LazyMotion`:** a larger bundle with no gain. Rejected (ADR 0012).

## Risks / Trade-offs

- [Two sets of motion durations: `motion.ts` and `tokens.css`] → Each file names what it owns. Review checks that no duration appears twice.
- [The inline theme script and `lib/theme.ts` can drift] → Tests run on `lib/theme.ts`; a test reads the script text from `app.html` and checks it uses the same key and values.
- [Translucent popovers over charts] → `--glass-popover` is opaque enough for text. Checked in the browser review.
- [A `motion.` element in place of `m.` breaks strict `LazyMotion`] → Strict mode throws in development. The review checks imports, and task 2.2 checks the build size.
