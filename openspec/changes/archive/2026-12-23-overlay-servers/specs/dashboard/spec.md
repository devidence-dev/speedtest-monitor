# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Chart speed and latency

The dashboard SHALL show one chart of speeds in Mbps and one of latencies in milliseconds, each with a single vertical axis that starts at zero and a horizontal axis proportional to time. Each line and each average SHALL cover the tests of one server only. A failed test or unknown value SHALL leave a gap in the lines of its server.

#### Scenario: Failed test inside the range

- **WHEN** a test of a server failed between two completed ones of the same server
- **THEN** the lines of that server are interrupted there, its averages do not count it, and the lines of other servers are not interrupted

#### Scenario: Reading a point

- **WHEN** the reader points at or touches a moment in a chart
- **THEN** the date, the server, and the value of every visible series of the nearest test are shown

## REMOVED Requirements

### Requirement: Filter the charts by server

**Reason**: Showing the servers over each other answers the same question without switching.

**Migration**: Addresses with a `server` parameter keep working and ignore it.
