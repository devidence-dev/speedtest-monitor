# scheduled-testing Specification

## Purpose

Measure the internet connection at the times the owner chooses and keep a record of every test, including the ones that fail.

## Requirements

### Requirement: Tests follow the configured schedule

The system SHALL start a test when a time of the configured five-field cron expression passes, evaluated in the configured time zone. An empty expression SHALL disable scheduled tests.

#### Scenario: Scheduled time in the configured time zone

- **WHEN** the schedule is `0 8 * * *`, the time zone is `America/Guayaquil`, and the time reaches 13:00 UTC
- **THEN** exactly one test starts

#### Scenario: No schedule

- **WHEN** the schedule is empty
- **THEN** no scheduled test starts

#### Scenario: Application was down at the scheduled time

- **WHEN** the application starts after a scheduled time has passed
- **THEN** that test is not run later

### Requirement: Only one test runs at a time

The system MUST NOT run two tests at the same time, whether scheduled or manual.

#### Scenario: Second test requested during a test

- **WHEN** a test is requested while another one is running
- **THEN** the request is refused and no result is recorded for it

#### Scenario: Scheduled time passes during a test

- **WHEN** a scheduled time passes while a manual test is running
- **THEN** the scheduled test starts after the manual test ends

### Requirement: Scheduled tests use the selected servers

The system SHALL run each scheduled test against one of the selected servers, chosen at random. When no server is selected, the Ookla CLI SHALL choose.

#### Scenario: Several servers selected

- **WHEN** a scheduled test starts and several servers are selected
- **THEN** the test uses one of them

### Requirement: Every test leaves a result

The system SHALL record the start time in UTC, the trigger, and the status of every test. A completed test SHALL also record its server, speeds in bits per second, latencies, jitter, packet loss when reported, and the original CLI output. A latency or jitter that the CLI leaves out, or that is negative or longer than two minutes, SHALL be recorded as unknown. A failed test SHALL record an error message instead of measurements.

#### Scenario: Completed test

- **WHEN** a test ends successfully
- **THEN** its result is `completed` and holds the measurements and the server

#### Scenario: Impossible latency

- **WHEN** the CLI reports a download latency of 4933393315 ms in a successful test
- **THEN** the result is `completed`, its download latency is unknown, and its other measurements and original output are kept

#### Scenario: Failed test

- **WHEN** the CLI fails, is missing, or runs longer than two minutes
- **THEN** the result is `failed` and holds a message that explains the failure

#### Scenario: Application stops during a test

- **WHEN** the application stops while a test is running
- **THEN** the result is `failed` with the message "The test was interrupted.", at the latest after the next start

### Requirement: The CLI does not receive application secrets

The system MUST NOT pass the application's environment variables to the Ookla CLI, except `PATH` and `HOME`.

#### Scenario: Secret in the environment

- **WHEN** a test runs while `APP_KEY` is set for the application
- **THEN** the CLI's environment does not contain `APP_KEY`
