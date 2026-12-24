# Spec Delta

## MODIFIED Requirements

### Requirement: Show the latest completed test

The dashboard SHALL show, in one "Latest test" panel, the download speed, upload speed, ping, and packet loss of the most recent completed test, with its date and server. The four values SHALL be separated by hairlines. A value that is unknown SHALL be shown as unknown, never as zero.

#### Scenario: Completed test

- **WHEN** the most recent completed test measured 1437288048 bits per second of download
- **THEN** the dashboard shows a download speed of 1,437 Mbps

#### Scenario: Unknown value

- **WHEN** the most recent completed test has no packet loss value
- **THEN** its packet loss is shown as "—"

#### Scenario: Most recent test failed

- **WHEN** a test failed after the most recent completed one
- **THEN** the dashboard shows the values of the completed test, and a notice with the date and error of the failed one

#### Scenario: No results

- **WHEN** no test was ever recorded
- **THEN** the panel says that there are no results yet, shows no values and no charts, and still shows what happens next
- **AND** an administrator still sees the "Test now" button

## ADDED Requirements

### Requirement: Keep the latest test panel compact

The panel SHALL show, as chips, the date of the latest test, its server, and the next scheduled test. While a test runs, the chip SHALL say so instead of the next test. On a phone the four values SHALL stand in two rows of two.

#### Scenario: Running test

- **WHEN** a test is running
- **THEN** the panel shows that a test is running and no next-test time

#### Scenario: Phone

- **WHEN** the dashboard is shown on a phone
- **THEN** the four values stand in two rows of two without being cut, and the chips wrap inside the panel without overlapping
