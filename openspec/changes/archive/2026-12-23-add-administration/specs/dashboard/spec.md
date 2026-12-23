# Spec Delta

## MODIFIED Requirements

### Requirement: Stay up to date

An open dashboard SHALL refresh its data every minute, and every few seconds while a test runs, without losing the selected range, the visible series, or the visible servers.

#### Scenario: New test while the page is open

- **WHEN** a test completes while the dashboard is open
- **THEN** its values appear within about a minute, without reloading the page

#### Scenario: Scheduled test starts while the page is open

- **WHEN** a scheduled test starts while the dashboard is open
- **THEN** the page shows that a test is running at the next refresh, and its result within about five seconds after it ends
