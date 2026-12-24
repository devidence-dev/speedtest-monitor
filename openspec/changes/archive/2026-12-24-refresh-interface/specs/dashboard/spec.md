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

### Requirement: Tell servers apart without relying on tone

The server of a line SHALL be readable from its tone and from the tooltip. Where the chart is wide enough, its name SHALL also stand at the end of the line, without overlapping other names.

#### Scenario: Almost equal values

- **WHEN** two servers end at 1437 and 1438 Mbps
- **THEN** both names are readable at the end of their lines

#### Scenario: Narrow screen

- **WHEN** the chart is shown on a phone
- **THEN** the names at the end of the lines are left out, and the tooltip still names the servers

## ADDED Requirements

### Requirement: Keep the latest test panel compact

The panel SHALL show, as chips, the date of the latest test, its server, and the next scheduled test. While a test runs, the chip SHALL say so instead of the next test. On a phone the four values SHALL stand in two rows of two.

#### Scenario: Running test

- **WHEN** a test is running
- **THEN** the panel shows that a test is running and no next-test time

#### Scenario: Phone

- **WHEN** the dashboard is shown on a phone
- **THEN** the four values stand in two rows of two without being cut, and the chips wrap inside the panel without overlapping

### Requirement: Show which servers are on

Each server button SHALL carry one dot. The dot of every visible server SHALL be the same green. The dot of a hidden server SHALL be an empty grey ring.

#### Scenario: Two servers, one hidden

- **WHEN** two servers have tests and the reader turns one off
- **THEN** its dot is an empty grey ring, and the dot of the other stays green

### Requirement: Show which series are on

The button of a visible series SHALL be tinted in the color of its line. The button of a hidden series SHALL have no color. The range buttons SHALL stay neutral, because a range is not a line. "Test now" SHALL stand out from all of them.

#### Scenario: Series turned off

- **WHEN** the reader turns the upload off
- **THEN** its button and the sample on it turn grey, and the button of the download keeps the blue of its line

### Requirement: Read a moment of a chart

When the reader points at a chart or touches it, a tooltip SHALL show the date and time of the nearest test, its server, and one column per solid line, with its name, value, and unit. The average or jitter that belongs to a solid line SHALL stand below its value. When the solid line is hidden, its dashed line SHALL have a column of its own.

#### Scenario: Speed of a test

- **WHEN** the reader points at the test of 24 Dec, 10:00 on Netlife, with 1,431 Mbps of download, 732 of upload, and averages of 1,374 and 702
- **THEN** the tooltip says "24 Dec, 10:00" and "Netlife", and shows "Download 1,431 Mbps" with "Avg. 1,374" below it, and "Upload 732 Mbps" with "Avg. 702" below it

#### Scenario: Several servers at the same moment

- **WHEN** the lines of two servers have a value at the same moment
- **THEN** the tooltip has one row of columns per server, each under the name of its server

#### Scenario: Only the average is on

- **WHEN** the reader turns off the download and leaves its average on
- **THEN** the tooltip shows a column "Avg. download" with the average as its value

#### Scenario: Unknown value

- **WHEN** a test has no value for one of the visible lines
- **THEN** the tooltip leaves that value out, and never shows zero for it

#### Scenario: Six latency series

- **WHEN** the reader turns on the six latency series
- **THEN** the tooltip has three columns, each with its jitter below its value

### Requirement: Keep the tooltip in place and up to date

The tooltip SHALL stay inside the width of the chart. It SHALL disappear when the pointer leaves the chart and when the chart is drawn again.

#### Scenario: Phone

- **WHEN** the reader touches a chart on a phone
- **THEN** the whole tooltip is inside the chart's width, and its columns wrap when they do not fit

#### Scenario: Refresh while pointing

- **WHEN** the dashboard refreshes while the tooltip is shown
- **THEN** no tooltip with old values stays on the chart
