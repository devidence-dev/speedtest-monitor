# results-history Specification

## Purpose
Let the reader look up every recorded test, with its exact values or the reason why it failed.

## Requirements

### Requirement: List every test

The history SHALL list all recorded tests, newest first, 25 per page, with their date, status, trigger, server, download speed, upload speed, ping, ping jitter, and packet loss. An unknown value SHALL be shown as "—".

#### Scenario: Several pages

- **WHEN** there are 30 recorded tests
- **THEN** the first page lists the 25 newest, the second page lists the other 5, and the reader can move between them

#### Scenario: Test without a server

- **WHEN** a recorded test has no server
- **THEN** it is listed, and its server is shown as "—"

#### Scenario: No results

- **WHEN** no test was ever recorded
- **THEN** the history says that there are no results yet

### Requirement: Explain failed tests

The history SHALL show the error message of each failed test. The status SHALL be readable without relying on color.

#### Scenario: Failed test

- **WHEN** a test failed with "The Ookla CLI is not installed."
- **THEN** its row shows the word "Failed" and that message

### Requirement: Keep network identifiers private

The pages MUST NOT send the browser the original output of a test, which holds IP and MAC addresses.

#### Scenario: Page data

- **WHEN** the dashboard or the history is opened
- **THEN** the data sent to the browser has no original output, IP address, or MAC address
