# dashboard Specification

## Purpose
Show at a glance how the internet connection performs now, when it will be measured again, and how it changed over a recent period.

## Requirements

### Requirement: Show the latest completed test

The dashboard SHALL show the download speed, upload speed, ping, and packet loss of the most recent completed test, with its date and server. A value that is unknown SHALL be shown as unknown, never as zero.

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
- **THEN** the dashboard says that there are no results yet, and shows no charts

### Requirement: Show what happens next

The dashboard SHALL show the date of the next scheduled test, or that no test is scheduled. While a test is running, it SHALL say so.

#### Scenario: Active schedule

- **WHEN** the schedule is `0 * * * *`, the time zone is `America/Guayaquil`, and it is 10:20 there
- **THEN** the dashboard shows the next test at 11:00

#### Scenario: Empty schedule

- **WHEN** the schedule is empty
- **THEN** the dashboard shows that no test is scheduled

### Requirement: Choose a time range

The dashboard SHALL offer the last 24 hours, the last 7 days, and the last 30 days, and start with 24 hours. The range SHALL be part of the page address and apply to both charts.

#### Scenario: Week selected

- **WHEN** the reader selects the week
- **THEN** both charts show the tests of the last 7 days, and reloading the page keeps the week selected

#### Scenario: Unknown range in the address

- **WHEN** the address asks for a range that does not exist
- **THEN** the dashboard shows the last 24 hours

### Requirement: Chart speed and latency

The dashboard SHALL show one chart of speeds in Mbps and one of latencies in milliseconds, each with a single vertical axis that starts at zero and a horizontal axis proportional to time. Each line and each average SHALL cover the tests of one server only. A failed test or unknown value SHALL leave a gap in the lines of its server.

#### Scenario: Failed test inside the range

- **WHEN** a test of a server failed between two completed ones of the same server
- **THEN** the lines of that server are interrupted there, its averages do not count it, and the lines of other servers are not interrupted

#### Scenario: Reading a point

- **WHEN** the reader points at or touches a moment in a chart
- **THEN** the date, the server, and the value of every visible series of the nearest test are shown

### Requirement: Series can be turned off

The reader SHALL be able to turn each series of a chart off and on, with a pointer or the keyboard. The browser SHALL remember the choice. On the first visit all speed series are visible, and ping is the only visible latency series.

#### Scenario: Choice remembered

- **WHEN** the reader turns on the upload latency, and opens the dashboard again later in the same browser
- **THEN** ping and upload latency are visible, and the other latency series are not

#### Scenario: Color stays with the series

- **WHEN** a series is turned off
- **THEN** the remaining series keep their colors

### Requirement: Stay up to date

An open dashboard SHALL refresh its data every minute, and every few seconds while a test runs, without losing the selected range, the visible series, or the visible servers.

#### Scenario: New test while the page is open

- **WHEN** a test completes while the dashboard is open
- **THEN** its values appear within about a minute, without reloading the page

#### Scenario: Scheduled test starts while the page is open

- **WHEN** a scheduled test starts while the dashboard is open
- **THEN** the page shows that a test is running at the next refresh, and its result within about five seconds after it ends

### Requirement: Use the configured time zone

The dashboard and the history SHALL show every date in the configured time zone, whatever the time zone of the device.

#### Scenario: Device in another time zone

- **WHEN** the configured time zone is `America/Guayaquil`, a test started at 17:00 UTC, and the device is in Madrid
- **THEN** the test is shown at 12:00

### Requirement: Stay readable on glass

Text SHALL keep a contrast of at least 4.5:1 with the surface behind it, in both themes. When the device asks for less transparency or more contrast, every surface SHALL be opaque. When it asks for less motion, nothing SHALL be animated.

#### Scenario: Reduced transparency

- **WHEN** the device asks for less transparency
- **THEN** panels, bars, and controls are opaque and are not blurred

#### Scenario: Reduced motion

- **WHEN** the device asks for less motion and the reader changes the range
- **THEN** the selection moves without animation

### Requirement: Contact no third party

Opening any page of the application MUST NOT make the browser contact another site.

#### Scenario: Page load

- **WHEN** the dashboard is opened
- **THEN** every request goes to the application's own address

### Requirement: Compare servers

When two or more servers have recorded tests, the dashboard SHALL offer each of them as a button that turns its lines off and on in both charts, with a pointer or the keyboard. Up to three servers SHALL be visible at once. The browser SHALL remember the choice. On the first visit the servers with the most recorded tests are visible, up to three. The latest result and the failure notice SHALL NOT depend on the choice.

#### Scenario: Two servers

- **WHEN** the history alternates between a server with a ping of 2 ms and one with 18 ms
- **THEN** the latency chart shows two separate lines, each with the name of its server

#### Scenario: Server turned off

- **WHEN** the reader turns one of two servers off
- **THEN** its lines and averages disappear from both charts, the other server keeps its tone, and the choice is still there on the next visit

#### Scenario: Limit reached

- **WHEN** three servers are visible and a fourth one exists
- **THEN** the fourth cannot be turned on until another is turned off, and the page says so

#### Scenario: Single server

- **WHEN** fewer than two servers have recorded tests
- **THEN** no server buttons and no server names are shown in the charts

#### Scenario: Remembered server no longer exists

- **WHEN** the browser remembers a server that has no recorded tests any more
- **THEN** it is ignored, and the other remembered servers stay visible

### Requirement: Tell servers apart without relying on tone

The server of a line SHALL be readable from its tone, from its button, and from the tooltip. Where the chart is wide enough, its name SHALL also stand at the end of the line, without overlapping other names.

#### Scenario: Almost equal values

- **WHEN** two servers end at 1437 and 1438 Mbps
- **THEN** both names are readable at the end of their lines

#### Scenario: Narrow screen

- **WHEN** the chart is shown on a phone
- **THEN** the names at the end of the lines are left out, and the buttons and the tooltip still name the servers
