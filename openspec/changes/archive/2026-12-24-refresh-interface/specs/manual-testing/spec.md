# Spec Delta

## ADDED Requirements

### Requirement: Keep the start control next to the result

The start button and its errors SHALL stay in the latest test panel, next to the result. Every reader SHALL see when the next test is, whether or not a test was ever completed.

#### Scenario: No completed test yet

- **WHEN** an administrator opens the dashboard and no test was ever completed
- **THEN** the panel shows the "Test now" button and the next scheduled test

#### Scenario: Viewer without a completed test

- **WHEN** a person with the role `user` opens the dashboard and no test was ever completed
- **THEN** the panel shows the next scheduled test and no button

#### Scenario: Start refused

- **WHEN** starting a test fails, for example because another one is running
- **THEN** the reason is shown next to the button until the next attempt
