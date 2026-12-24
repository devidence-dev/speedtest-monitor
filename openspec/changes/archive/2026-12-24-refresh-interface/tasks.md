# Tasks

## 1. Server

- [x] 1.1 Write the tests for the date parser first, in `handlers/results`: every accepted form, the year rule with today before and after the date, month names, not-a-date, impossible dates (`31/02`), future dates, the 50-character limit, and a day with a clock change in `America/New_York` on 2026-03-08. Verify that `go test ./handlers/results` fails for the missing parser, run in Docker.
- [x] 1.2 Write the parser as a pure function that returns the range (start, end, label) or no date. Verify that the tests from 1.1 pass and that `gofmt` and `go vet` are clean.
- [x] 1.3 Write the feature tests first in `tests/feature/results_test.go`: `?date=` filters the list, the props `date` and `dateLabel` are sent, a date without tests shows the empty message for that date, text that is not a date lists every test with `dateLabel` null, and paging keeps the filter. Verify that the new tests fail.
- [x] 1.4 Change `handlers/results/results.go` to read `date`, use the parser from 1.2, and send the two props. Verify that `go test ./tests/feature -run Results` passes and that the existing results tests still pass.
- [x] 1.5 Check that the settings tests cover an empty `search`, which returns the servers near the connection. Add a test if none does. Verify that `go test ./tests/feature -run Settings` passes.

## 2. Foundations

- [x] 2.1 Add `motion` with the exact version `15.0.3` to `package.json` and the lock file. Verify that `package.json` pins `"15.0.3"` without a range and that `npm run types:check` passes, run in Docker.
- [x] 2.2 Write a test first for the counting function of `resources/js/lib/motion.ts`. Then write the file, which also holds the durations, easings and stagger, load `LazyMotion` with `domAnimation` in strict mode, and wrap the root in `MotionConfig reducedMotion="user"` in `app.tsx`. Verify that `npm test` passes and that `npm run build` passes. Record the size of the built JavaScript before and after the change in the task report.
- [x] 2.3 Check ADR 0012 and its row in `docs/adr/README.md` against this change: version, license, the imports, and the alternative. Verify with `grep -n "15.0.3" docs/adr/0012-motion-library.md docs/adr/README.md` and by reading both.
- [x] 2.4 Add `--on-accent`, `--glass-popover`, and `--glass-well` to `resources/css/tokens.css`, each with `light-dark()`. Write a test first in `resources/js/lib/tokens.test.ts` that reads the file and checks the contrast of `--on-accent` on `--accent`, and of `--ink` on `--glass-popover`, in both themes, at least 4.5:1. Verify that `npm test` and `scripts/check-tokens.sh` pass.
- [x] 2.5 Write the theme functions first in `resources/js/lib/theme.test.ts`: parse a stored value (invalid, missing, and unavailable storage mean `auto`), the attribute for each theme, and the key `speedtest.theme`. Then write `lib/theme.ts`. Verify that `npm test` passes.
- [x] 2.6 Add the inline script to `resources/views/app.html` that sets `data-theme` before the first paint. Add `[data-theme="light"]` and `[data-theme="dark"]` rules in `tokens.css` that set `color-scheme`. Write a test that reads `app.html` and checks that the script uses the same key and values as `lib/theme.ts`. Verify that `npm test` passes and that a Chrome page with dark stored shows no light frame, checked in the review task 4.2. (Implemented and `npm test` passes; Chrome first-paint check pending 4.2.)
- [x] 2.7 Build the `ThemeSwitch` primitive: three icon buttons named "Auto", "Light", and "Dark", with `aria-pressed`. Make `LineChart` and the other chart readers redraw on the switch and on a change of the device scheme. Verify with `npm run types:check`, Biome, and in review task 4.2 that the chart colors change without a reload. (Implemented and `types:check`/Biome pass; live chart redraw check pending 4.2.)
- [x] 2.8 Write the test first for `sectionFromPath` in `resources/js/lib/navigation.test.ts`: `/` is dashboard, `/results` and `/results?page=2` are history, `/settings` is settings, and anything else is none. Then write it. Verify that `npm test` passes.
- [x] 2.9 Make `AppLayout` a persistent layout, as the installed `@inertiajs/react` types allow (check `node_modules/@inertiajs/react/types` first). Remove the `status` prop. Login and Error use no layout. Add the navigation thumb, the account button, and the account `Popover` with Escape, outside click, page change, and focus return. Verify with `npm run types:check` and Biome, and in review task 4.2 that the bar stays mounted when the page changes. (Implemented and `types:check`/Biome pass; mounted bar check pending 4.2.)
- [x] 2.10 Add the `Popover` primitive with the same behavior, using `--glass-popover` and the motion from `motion.ts`. Verify with `npm run types:check` and in review task 4.2 with the keyboard. (Implemented and `types:check`/Biome pass; keyboard check pending 4.2.)
- [x] 2.11 Add `tone="primary"` to `Button`, extend `Badge` with the tones the pages need, and add `AnimatedNumber`, which counts from the old value to the new one and shows the final value at once with reduced motion. Write the counting function first in `lib/motion.test.ts`. Verify that `npm test` and `npm run types:check` pass.
- [x] 2.12 Add the button variant to `SegmentedControl`, with the sliding thumb from `motion.ts`. Verify with `npm run types:check` and Biome, and in review task 4.2 that the thumb slides and stops at once with less motion. (Implemented and `types:check`/Biome pass; thumb/reduced-motion check pending 4.2.)

## 3. Pages

### 3.1 Dashboard

- [x] 3.1 Write the tests first in `resources/js/lib/dashboard.test.ts` for the next-test text: a time, "A test is running", or "No test is scheduled". Then write the function. Verify that `npm test` passes.
- [x] 3.2 Build the "Latest test" panel: heading, chips, and the four values with hairlines. Verify with `npm run types:check`, Biome, and `scripts/check-tokens.sh`.
- [x] 3.3 Add the "Test now" button and the server selector for administrators, with the first option unchanged. Show the start error next to the button. Show the next-test chip for everyone when no test is completed. Verify with the existing manual-testing feature tests, and in review task 4.2 with a viewer account.
- [x] 3.4 Add the chart row: the server buttons in a group labelled "Servers" on the left, the range on the right, and the limit text. Verify with `npm run types:check` and in review task 4.2 at a phone width.
- [x] 3.5 Add the motion to the dashboard: the entrance, the sweep and pulse while a test runs, and the chart reveal on a wrapper keyed by the range. Check that `LineChart` still has `animation: false`. Verify with `npm run types:check`, and in review task 4.2 that a refresh does not replay any of it.

### 3.2 History

- [x] 3.6 Write the tests first in `resources/js/lib/dateFilter.test.ts` for the 300 ms delay and the reset to page 1. Then write the debounce helper and the filter field, which sends `router.get` with `replace: true`. Verify that `npm test` passes.
- [x] 3.7 Show the chip with the interpretation and the count, the message for a date without tests, and the examples for text that is not a date. Verify with `npm run types:check`, Biome, and the feature tests from 1.3, and in review task 4.2 with real data.

### 3.3 Settings

- [x] 3.8 Lay out each section with its title and description on the left and its panel on the right, and the title above on a phone. Verify with `npm run types:check`, Biome, and in review task 4.2 at a phone width.
- [x] 3.9 Write the tests first in `resources/js/lib/serverPicker.test.ts`: filter the history group by text, mark selected servers as not selectable, the limit message at ten, and the empty states. Then write the functions. Verify that `npm test` passes.
- [x] 3.10 Build the server combobox: the field, the selected list, the panel with "Already in your history" and "Near you", arrow keys, Enter, Escape, the visible active option, and the 300 ms search. Verify with `npm run types:check`, Biome, and in review task 4.2 with the keyboard and a slow Ookla list.
- [x] 3.11 Write the test first in `resources/js/lib/schedule.test.ts` for "changed": a value that returns to the saved one is unchanged. Then make Save enabled only when changed, and make the schedule summary a compact strip and the policy two buttons. Verify that `npm test` passes and that the retention confirmation feature tests still pass.

### 3.4 Glass after the owner's review

- [x] 3.12 Bring the tokens and the glass recipe to the approved values: blur on a pseudo-element, a silver rim for panels, a weaker one for controls, translucent popovers with a scroll area inside, and glass fields. Verify with contrast tests in `tokens.test.ts` that composite the translucent colors, and with `scripts/check-tokens.sh`.
- [x] 3.13 Light theme: the blue bands and the light series palette with its third tone. Verify in review task 4.2.
- [x] 3.14 Write the test first for the scattered lights (one per cell at most, inside the page, within the limits of size and strength). Then add the layer behind the content. Verify that `npm test` passes and that less transparency shows none.
- [x] 3.15 Write the test first for the progress of a line (first show, stagger, averages last, new key, new range, refresh in the middle). Then trace the lines with a tip. Verify that `npm test` passes.
- [x] 3.16 Buttons: "Test now" and Save as tinted glass, series and server buttons in the color of their line, one green for the server dots, and no color when off. Verify in review task 4.2.
- [x] 3.17 Navigation without a container and with icons. Verify with `npm run types:check` and in review task 4.2.
- [x] 3.18 Lists: the chosen option and the pointed one look different, in the native lists that can be styled and in the server list. Verify in review task 4.2.
- [x] 3.19 Write the test first for the names of providers. Then use the function wherever a server name is shown. Verify that `npm test` passes.
- [x] 3.20 History table: a turquoise badge for completed tests, a header strip, softer units and cities, and a highlighted row. Verify with the results feature tests and in review task 4.2.

### 3.5 History table and danger buttons

- [x] 3.21 Write the tests first in `resources/js/lib/results.test.ts`: tests grouped by day in the configured time zone and in the order received, the day label ("Wednesday 23 Dec"), two years with the same day and month kept apart, an empty list, and the share of a value (highest, small, null, highest of zero or none). Then write `resources/js/lib/results.ts`. Verify that `npm test` passes.
- [x] 3.22 Rebuild `ResultsTable` and the heading of the history as the design says. Remove what no longer has a user (badge tones, tokens, CSS). Verify with `npm run types:check`, Biome, `scripts/check-tokens.sh`, and in review task 4.2 with real data.
- [x] 3.23 Write the contrast tests first in `tokens.test.ts` for the danger text on `--glass-danger` and on the quiet button, and for the white label on the solid button at rest and under the pointer, in both themes. Then add the danger tokens and recipes, and use them in "Remove", "Delete and save", the retention notice, the failure notice, and the login alert. Verify that `npm test` and `scripts/check-tokens.sh` pass.
- [x] 3.24 Update `docs/design-system.md` and ADR 0009 for the new tokens, tones, and the glow of the danger button. Verify by reading both against `tokens.css`.

### 3.6 Chart tooltip, account panel, and session buttons

- [x] 3.25 Write the tests first in `resources/js/lib/tooltip.test.ts`: one server with solid and dashed lines paired in one column, a dashed line without its solid one, several servers, unknown values left out, the six latency series in three columns, no points, and the place of the box (more room left, more room right, moved inside a narrow chart). Then write `resources/js/lib/tooltip.ts`. Verify that `npm test` passes.
- [x] 3.26 Replace the painted tooltip of `LineChart` with `ChartTooltip`, and update the crosshair and the pointed test. Verify with `npm run types:check` and in review task 4.2 with one and several servers, both charts, both themes, and a phone width.
- [x] 3.27 Write the contrast tests first in `tokens.test.ts` for the label of the contrast button at rest and under the pointer, and for the username and "Admin" over the light of the account panel, in both themes. Then add the tokens and recipes, `tone="contrast"` on `Button`, and `tone="primary"` on `ButtonLink`. Verify that `npm test` and `scripts/check-tokens.sh` pass.
- [x] 3.28 Rebuild the account panel and use the new tones in "Sign out" and "Sign in with Authelia". Verify with `npm run types:check` and in review task 4.2, also for a viewer and a long username.
- [x] 3.29 Update `docs/design-system.md` for the new tokens, tones, classes, and components. Verify by reading it against the code.
- [x] 3.30 Run `scripts/validate.sh` and `openspec validate refresh-interface --strict` again. Verify that both pass.

## 4. Validation

- [x] 4.1 Run `scripts/validate.sh` and `openspec validate refresh-interface --strict`. Fix every finding at its cause. Verify that both pass and record their output. (Note: `betterleaks` failed in Docker only because this is a git worktree whose `.git` file points outside the mounted directory; all other checks, Biome, `gocognit`, `govulncheck`, race tests, 90.3% coverage, 95 JS tests, TypeScript, tokens, and build passed.)
- [x] 4.2 Review in a real browser, by the main session, with real data: both themes, a phone width, keyboard only, less motion, a slow Ookla list, the bar staying mounted between pages, no flash of the wrong theme, no replay on refresh, and the contrast of the text. Verify each item and report what was seen. This task is last. (Tested and accepted by the owner on 2026-12-24.)
