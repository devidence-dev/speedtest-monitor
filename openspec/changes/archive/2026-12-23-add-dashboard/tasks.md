# Tasks

## 1. Server

- [x] 1.1 Extract `speedtest.Next` from `due`, with unit tests for a normal schedule, a time zone, an empty schedule, and one that never comes. Verify that the existing schedule tests pass unchanged.
- [x] 1.2 Add the `Server` relationship to `models.Result`. Verify with a test that loads a result with its server and one without.
- [x] 1.3 Add `handlers/dashboard` at `/`, tests first, in `tests/feature/dashboard_test.go`: every server-side scenario of `specs/dashboard/spec.md`, including the ranges, the failure notice, a running test, and no results. Remove `handlers/welcome` and its test.
- [x] 1.4 Add `handlers/results` at `/results`, tests first, in `tests/feature/results_test.go`: every scenario of `specs/results-history/spec.md`, including that no page holds the original output, an IP address, or a MAC address.

## 2. Browser foundations

- [x] 2.1 Add `chart.js` 4.6.3 as an exact version. Remove the sample page, its artwork, the external fonts, and the unused styles. Verify that `npm run build` passes and that the built page refers to no other site.
- [x] 2.2 Write the pure functions in `resources/js/lib` with their tests: speed, latency, percentage, and date formatting, axis ticks, averages, and the stored series. Add the `test` script and run it in `scripts/validate.sh`. Verify that `npm test` passes, including a daylight saving change and an invalid stored value.
- [x] 2.3 Move `tokens.css` and `glass.css` to `resources/css`, clear Tailwind's defaults, and map the tokens. Add `scripts/check-tokens.sh` and call it from `scripts/validate.sh`. Verify that it passes, and that it fails for a file with `#fff`, one with `rgb(0 0 0)`, and one with `p-[13px]`.
- [x] 2.4 Build the six primitives in `resources/js/components/ui`. Verify that types and Biome pass, and that none of them mentions a test, a result, or a server.

## 3. Pages

- [x] 3.1 Build the layout, `StatTile`, `FailureNotice`, and the range selector, and compose the dashboard without charts. Verify that types, Biome, and the token check pass.
- [x] 3.2 Build `LineChart` and `SeriesLegend` with the tooltip, gaps, keyboard use, and theme change, and add both charts. Verify that types, Biome, and the token check pass.
- [x] 3.3 Build `ResultsTable`, `Pagination`, and the history page. Verify that types, Biome, and the token check pass.
- [x] 3.4 Update the Status and Development sections of `README.md`, including how to build the frontend and run the server in Docker. Verify by review.

## 4. Integration validation

- [x] 4.1 Run `scripts/validate.sh`, `npm run build`, and `openspec validate add-dashboard --strict`. Verify that all pass.
- [x] 4.2 Review both pages in a real browser with imported history: light and dark, phone and desktop, the three ranges, the legend with the keyboard, a device in another time zone, reduced transparency and motion, text contrast, and no requests to other sites. Compare them with the mock-up, then delete `mockup/`. Done by the main session, because the data is private.
