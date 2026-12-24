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
