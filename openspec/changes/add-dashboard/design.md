# Design

## Context

Inertia with React is installed and used only by the sample page. `models.Result` already hides `Raw` from JSON. `due` in `speedtest/schedule.go` computes the next scheduled time internally. There is no JavaScript test runner. A month of hourly tests is about 720 points.

## Goals / Non-Goals

**Goals:** two pages with little code, where the server sends data and the browser only formats and draws it.

**Non-Goals:** a published component library, a theme switch, live updates over WebSockets, and reducing the number of points.

## Decisions

### Server

- **Two handlers.** `handlers/dashboard.Show` at `/` and `handlers/results.Index` at `/results`. Queries live in the handlers, as the framework's conventions suggest.
- **Chart data uses `db.Table("results").Select(...)` into a small struct,** with only the columns a chart needs, for finished tests in the range. Loading whole models would read the original JSON of every test each minute.
- **The latest result and the history use `models.Result`** with a new `Server *Server` relationship, eager-loaded. In the history query, leave `raw` out if the query builder allows it for models.
- **`speedtest.Next(expression, timezone, after)`** is extracted from `due`, which then uses it. It returns the zero time when nothing is scheduled. The dashboard treats an invalid schedule as nothing scheduled, because the scheduler already reports that error.
- **Props:** `latest`, `failure` (a failed test newer than `latest`), `running`, `nextTestAt`, `timezone`, `range`, `points`. Absent values are `null`.
- **Range** is the query parameter `range` with `24h`, `week`, or `month`. Any other value means `24h`.

### Browser

- **`chart.js` 4.6.3, exact version, without `react-chartjs-2`.** One component of ours wraps it. Import only the line, point, linear scale, and tooltip parts. No date adapter: the horizontal axis is linear in milliseconds, and a pure function builds the ticks by walking whole hours and keeping those that match in the configured time zone: every 3 hours for a day, midnight for a week, and every fifth midnight for a month.
- **The legend is HTML,** a row of `<button aria-pressed>`, instead of the canvas legend, which cannot be used with a keyboard. Each button has a short line sample, solid or dashed like its series.
- **Three hues, two line styles.** The hue says the direction and the dash says the derived value, in both charts: download is blue, upload is orange, ping is aqua, and an average or jitter is the dashed line of its direction. These three hues are distinguishable with color blindness in both themes. Six hues in one chart are not. Text never uses a series color.
- **Chart behavior:** 2 px lines, points only when there are 24 or fewer, monotone curves, which never pass beyond the measured values, light grid, no animation, `spanGaps: false`, tooltip for all visible series at the nearest moment with a thin vertical line. The canvas has `role="img"` and a label, and the page links to the history, which is the table view of the same data.
- **Averages** are computed in the browser from the points, in a pure function.
- **Visible series** are kept in `localStorage`, one key per chart. Unreadable or unavailable storage falls back to the defaults.
- **Refresh** with Inertia's `usePoll(60000)`.
- **Pagination** shows "Previous", "Next", and "Page 2 of 30", from the paginator's own fields. The framework's `links` labels contain HTML and would need `dangerouslySetInnerHTML`.
- **Fonts:** the system font stack. Remove the links to `fonts.bunny.net` from `app.html`.
- **Tests of pure functions** (formatting, ticks, averages, stored series) use Node's built-in runner, `node --test`, which runs TypeScript directly. No new dependency. `scripts/validate.sh` runs them after `tsc`.

### Design system

`mockup/tokens.css` and `mockup/glass.css` are the real files, not examples: move them to `resources/css/` unchanged. `mockup/index.html` is the visual reference for layout, sizes, and states. Its script is throwaway code and must not be copied. Delete `mockup/` from the change when the pages match it.

Each layer uses only the layers above it in this table (ADR 0009):

| Layer | Where | Contents | Knows about |
|---|---|---|---|
| Tokens | `resources/css/tokens.css` | colors, glass, type, shape, elevation, motion | nothing |
| Glass recipe | `resources/css/glass.css` | `.glass`, `.glass-panel`, `.glass-bar`, `.glass-control` | tokens |
| Primitives | `resources/js/components/ui/` | `GlassPanel`, `GlassBar`, `SegmentedControl`, `ToggleChip`, `Badge`, `ButtonLink` | recipe and tokens |
| Components | `resources/js/components/` | `StatTile`, `LineChart`, `SeriesLegend`, `FailureNotice`, `ResultsTable`, `Pagination` | primitives and their own props |
| Pages | `resources/js/pages/`, `resources/js/layouts/AppLayout.tsx` | `Dashboard`, `Results/Index`, header | components and server props |

- **Tailwind only offers the tokens.** `app.css` clears its default colors, text sizes, radii, shadows, blurs, and fonts with `initial`, and maps the tokens with `@theme inline`. The 4 px spacing scale stays. A class such as `bg-blue-500` then produces nothing.
- **`scripts/check-tokens.sh`,** called by `scripts/validate.sh`, fails when a file under `resources/` other than `tokens.css` holds a raw color or a Tailwind arbitrary value such as `p-[13px]`.
- **SOLID in the interface:** a primitive has one job and no knowledge of speed tests. A new variant sets variables and does not edit the recipe. A component receives only the props it shows: `LineChart` gets series and points, not results, and `SegmentedControl` serves both the navigation and the range because it only receives links. A primitive is added when something uses it.
- **`SegmentedControl` renders links** with `aria-current`, because the page and the range are addresses. `ToggleChip` is a button with `aria-pressed`.
- **Glass inside glass is not blurred.** Only panels and bars use `backdrop-filter`.
- **Colors read by the chart** are registered with `@property`. Without it, a script reads the text `light-dark(...)` instead of a color.
- **No refraction.** The distortion of Apple's material needs SVG filters that only Chromium applies to a backdrop. Blur, rim light, and sheen work everywhere.

Pure functions and their tests go in `resources/js/lib/`, and shared types in `resources/js/types/`.

## Risks / Trade-offs

- [The pages have no login yet] → The server listens on `127.0.0.1` by default, and there is no production image. The login comes before the deployment.
- [A test every minute would put 43,000 points in the month] → Accepted. Hourly tests are the known use, and each test uses about 2 GB.
- [Blur costs graphics work on weak devices] → At most seven blurred surfaces per page, none nested, and none when the device asks for less transparency.
- [Orange and aqua have low contrast on white] → Values are also in the tiles, the tooltip, and the history.
