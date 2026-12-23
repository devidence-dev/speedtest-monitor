# Spec Delta

## ADDED Requirements

### Requirement: Filter the charts by server

The dashboard SHALL let the reader limit both charts and their averages to the tests of one server, and start with all servers. It SHALL offer every server that has at least one recorded test, by name and location, whatever the time range. The server SHALL be part of the page address. The filter SHALL NOT change the latest result or the failure notice.

#### Scenario: One server selected

- **WHEN** the history has tests of two servers and the reader selects one
- **THEN** both charts and their averages use only the tests of that server, and the latest result stays the same

#### Scenario: Failed tests

- **WHEN** a server is selected
- **THEN** its failed tests leave a gap, and failed tests of other servers or without a server do not

#### Scenario: Server and range together

- **WHEN** a server is selected and the reader changes the time range, or the other way around
- **THEN** the other choice is kept, and reloading the page keeps both

#### Scenario: Unknown server in the address

- **WHEN** the address asks for a server that is not offered, or for a value that is not a server
- **THEN** the charts show all servers

#### Scenario: Server without tests in the range

- **WHEN** the selected server has no test in the selected time range
- **THEN** the charts are empty, and the filter still shows that server

#### Scenario: Single server

- **WHEN** fewer than two servers have recorded tests
- **THEN** the filter is not shown
