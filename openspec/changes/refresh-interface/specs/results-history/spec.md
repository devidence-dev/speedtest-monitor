# Spec Delta

## MODIFIED Requirements

### Requirement: List every test

The history SHALL list all recorded tests, newest first, 25 per page, with their date, status, trigger, server, download speed, upload speed, ping, ping jitter, and packet loss. When a date filter is set, it SHALL list only the tests of that date. An unknown value SHALL be shown as "—".

#### Scenario: Several pages

- **WHEN** there are 30 recorded tests
- **THEN** the first page lists the 25 newest, the second page lists the other 5, and the reader can move between them

#### Scenario: Test without a server

- **WHEN** a recorded test has no server
- **THEN** it is listed, and its server is shown as "—"

#### Scenario: No results

- **WHEN** no test was ever recorded
- **THEN** the history says that there are no results yet

## ADDED Requirements

### Requirement: Filter by date

The history SHALL offer a field "Filter by date". While the reader types, the list SHALL update 300 ms after the last key, with the text in the page address as `date`. The filter SHALL ignore case and surrounding spaces, read at most the first 50 characters, and read dates in the configured time zone.

#### Scenario: Typing waits

- **WHEN** the reader types `dec` and pauses for 300 ms
- **THEN** the list updates once, and the keys typed before the pause send no request

#### Scenario: Page and reload

- **WHEN** the reader filters by `dec` and goes to page 2, then reloads the page
- **THEN** the address holds `date=dec` and the page, and the filter is still set

#### Scenario: Typing again

- **WHEN** the reader is on page 2 and changes the filter
- **THEN** the list starts again at page 1, and the change replaces the browser history entry instead of adding one per key

#### Scenario: Long text

- **WHEN** the reader types more than 50 characters
- **THEN** only the first 50 are read

### Requirement: Read common date forms

The filter SHALL accept `today`, `yesterday`, `2026-12-23`, `2026-12`, `23/12/2026`, `23/12` (day first), `23 dec`, `23 december`, `23 dec 2026`, `dec`, and `december 2026`. A month name is English and may be shortened to any beginning of at least three letters, so that the list does not jump while the reader types it. Without a year, the filter uses the most recent such date that is not in the future.

#### Scenario: Day with tests

- **WHEN** the reader types `23 dec 2026` and 12 tests were recorded that day
- **THEN** the list shows those 12 tests, and a chip says "23 Dec 2026" and "12 tests"

#### Scenario: Same date, other forms

- **WHEN** the reader types `23/12/2026`, `2026-12-23`, or `23 december 2026`
- **THEN** the list shows the same tests as for `23 dec 2026`

#### Scenario: Day without a year

- **WHEN** today is 10 December 2026 and the reader types `23 dec`
- **THEN** the filter uses 23 December 2025

#### Scenario: Month

- **WHEN** the reader types `december 2026`
- **THEN** the list shows the tests of the whole month, and the chip says "December 2026"

#### Scenario: Month without a year

- **WHEN** today is 23 December 2026 and the reader types `dec`
- **THEN** the filter uses December 2026, which has started

#### Scenario: Month typed letter by letter

- **WHEN** the reader types `dece` or `sept`
- **THEN** the filter uses December or September, as for the full name

#### Scenario: Text that is not a date

- **WHEN** the reader types `hello`, `de`, or `decimal`
- **THEN** the filter does nothing: every test stays listed, and the page shows examples of accepted dates

#### Scenario: Impossible date

- **WHEN** the reader types `31/02`
- **THEN** it counts as text that is not a date

#### Scenario: Future date

- **WHEN** the reader types a date that has not come yet, such as `31 dec 2027`
- **THEN** it counts as text that is not a date yet, and every test stays listed

#### Scenario: Date without tests

- **WHEN** the reader types `1 jan 2020` and no test was recorded that day
- **THEN** the page says that no test was recorded on 1 Jan 2020, and does not say that no test was ever recorded

#### Scenario: Day with a clock change

- **WHEN** the configured time zone changes its clock on the chosen day
- **THEN** the day runs from local midnight to the next local midnight, and no test is missed or counted twice
