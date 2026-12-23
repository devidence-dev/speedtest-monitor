# Spec Delta

## MODIFIED Requirements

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
