# tracker-import Specification

## Purpose
Bring the test history of an existing Speedtest Tracker SQLite database into Speedtest Monitor without changing the source and without duplicating results.

## Requirements

### Requirement: Import finished tests

The system SHALL import the `completed` and `failed` results of the source database. Results with any other status SHALL be skipped and counted.

#### Scenario: Completed test

- **WHEN** the source holds a completed test with a download bandwidth of 125000000 bytes per second
- **THEN** the imported result is `completed`, its download speed is 1000000000 bits per second, and it keeps its trigger, server, latencies, jitter, packet loss, and original JSON

#### Scenario: Failed test

- **WHEN** the source holds a failed test
- **THEN** the imported result is `failed`, holds the original error message, and has no measurements

#### Scenario: Unfinished test

- **WHEN** the source holds a test with status `running`
- **THEN** it is not imported and is counted as skipped

### Requirement: Convert dates to UTC

The command SHALL require the time zone in which the source stores its dates, and SHALL store the imported dates in UTC.

#### Scenario: Source in local time

- **WHEN** the time zone is `America/Guayaquil` and a source date is `2026-12-23 12:00:01`
- **THEN** the imported date is `2026-12-23 17:00:01` UTC

#### Scenario: Missing or unknown time zone

- **WHEN** the time zone is missing or is not a known name
- **THEN** the command fails with a message that names the option, and imports nothing

### Requirement: Import can be repeated

Importing the same source again MUST NOT duplicate or change results that were already imported.

#### Scenario: Second import with new results

- **WHEN** a source is imported, gains one completed test, and is imported again
- **THEN** exactly one result is added and the others are unchanged

### Requirement: The source is never changed

The system MUST open the source database read-only.

#### Scenario: Import from a read-only file

- **WHEN** the source file cannot be written
- **THEN** the import succeeds

#### Scenario: Source does not exist

- **WHEN** the path does not exist
- **THEN** the command fails with a message that names the path, and no file is created there

### Requirement: Existing servers keep their data

The system SHALL add the servers that the imported results refer to when they are not known yet, and MUST NOT change servers that are already known. Added servers SHALL NOT be selected.

#### Scenario: Known and selected server

- **WHEN** an imported result refers to a server that is already known and selected
- **THEN** that server keeps its name and stays selected

#### Scenario: Failed test on a server without details

- **WHEN** a failed test names a server ID that no completed test describes and that is not known
- **THEN** the result is imported without a server

### Requirement: Import is complete or has no effect

The system SHALL import all results in one step: an unexpected error leaves the database as it was. A completed result whose data cannot be read SHALL be skipped, counted, and reported with its source ID, without stopping the import.

#### Scenario: Unreadable result

- **WHEN** one completed result in the source has invalid JSON
- **THEN** the other results are imported, and the output names the ID of the skipped one

### Requirement: Report the outcome

The command SHALL print the number of results imported, already present, and skipped.

#### Scenario: Repeated import without news

- **WHEN** a source with 729 imported results is imported again unchanged
- **THEN** the output reports 0 imported and 729 already present
