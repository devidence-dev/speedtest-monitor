# manual-testing Specification

## Purpose
Let administrators measure the connection at once, for example after a change in the network or while something feels slow.

## Requirements

### Requirement: Start a test by hand

An administrator SHALL be able to start a test from the dashboard. The answer SHALL come at once, without waiting for the test. The result SHALL be recorded with the trigger `manual`.

#### Scenario: Automatic server

- **WHEN** an administrator starts a test without choosing a server
- **THEN** one of the selected servers is used at random, or the one Ookla chooses when none is selected

#### Scenario: Chosen server

- **WHEN** two servers are selected and the administrator chooses one
- **THEN** the test uses that server

#### Scenario: Server that is not selected

- **WHEN** a request names a server that is not selected
- **THEN** it is refused, and no test starts

#### Scenario: Another test is running

- **WHEN** an administrator starts a test while another one is running
- **THEN** no second test starts, and the page says that one is already running

#### Scenario: Page closed

- **WHEN** the administrator closes the browser during the test
- **THEN** the test goes on and its result is recorded

### Requirement: Follow the test

While a test runs, the dashboard SHALL say so and disable the button. When it ends, the dashboard SHALL show the result, or the reason why it failed.

#### Scenario: Test ends

- **WHEN** a test started by hand ends while the dashboard is open
- **THEN** its result appears within about five seconds, and the button can be used again

#### Scenario: Application stops

- **WHEN** the application stops during the test
- **THEN** the result is recorded as failed with "The test was interrupted."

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
