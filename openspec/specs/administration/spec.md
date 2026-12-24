# administration Specification

## Purpose
Let administrators decide which servers are measured, when, and for how long the results are kept, from the application itself.

## Requirements

### Requirement: Only administrators change things

The system SHALL refuse the settings page, every change of a setting, and the start of a test to anyone whose role is not `admin`, whatever the page shows. The pages SHALL NOT offer these actions to them.

#### Scenario: Viewer sends the request anyway

- **WHEN** a person with the role `user` sends a request that changes a setting or starts a test
- **THEN** it is refused, and nothing changes

#### Scenario: Viewer uses the pages

- **WHEN** a person with the role `user` opens the dashboard
- **THEN** there is no link to the settings and no button to start a test

### Requirement: Choose servers

The settings SHALL show the selected servers with their name, location, and number, below a field "Add a server". An administrator SHALL be able to select and deselect servers. While the field is in use, the servers that have recorded tests SHALL be offered in a group "Already in your history", each with its number of tests. Every selected server is used by scheduled tests from the next one on. With no server selected, the page SHALL say that Ookla chooses the server.

#### Scenario: Server from the history

- **WHEN** an administrator selects a server that came with the imported history
- **THEN** it is selected, and the next scheduled test can use it without a restart

#### Scenario: Deselect

- **WHEN** an administrator deselects a server that has results
- **THEN** it is no longer used for scheduled tests, and its results stay

#### Scenario: Limit

- **WHEN** ten servers are selected
- **THEN** another one cannot be selected, and the page says why

#### Scenario: Keyboard choice

- **WHEN** an administrator uses the arrow keys and Enter in the field
- **THEN** the active option is visible, Enter selects it, and Escape closes the list and keeps the typed text

### Requirement: Search the list of Ookla

While the field is in use, the settings SHALL offer Ookla's servers. With no text they are the servers near the connection, under "Near you". With text they are the servers that match the city or provider, and the search SHALL wait 300 ms after the last key. A server SHALL be added only if Ookla's list or the application already knows it.

#### Scenario: Search

- **WHEN** an administrator searches for "Quito"
- **THEN** the panel lists matching servers with name, location, country, number, and distance, and marks the selected ones, which cannot be chosen again

#### Scenario: Loading

- **WHEN** Ookla's list has not answered yet
- **THEN** the panel says that the list is loading

#### Scenario: List not available

- **WHEN** Ookla's list does not answer or answers with something unexpected
- **THEN** the panel says that the list is not available, the group "Already in your history" still works, and the other settings keep working

#### Scenario: No matches

- **WHEN** no server matches the text
- **THEN** the panel says that no server matches

#### Scenario: Invented server

- **WHEN** a request asks to add a server that neither Ookla's list nor the application knows
- **THEN** it is refused, and no server is stored

### Requirement: Set the schedule

An administrator SHALL be able to turn scheduled tests off, choose a common interval, or enter a five-field cron expression, together with a time zone. The system SHALL refuse a schedule that is not valid or never comes and an unknown time zone, with a message at the field, and keep the previous values. The page SHALL show the next three tests in the chosen time zone.

#### Scenario: Every hour

- **WHEN** an administrator chooses every hour and the time zone `America/Guayaquil`
- **THEN** the next test starts at the next full hour without a restart, and the page shows the next three

#### Scenario: Invalid expression

- **WHEN** an administrator enters `61 * * * *`, `@every 5m`, `CRON_TZ=UTC 0 * * * *`, or `0 0 30 2 *`
- **THEN** the value is refused with a message, and the previous schedule stays in use

#### Scenario: Turned off

- **WHEN** an administrator turns scheduled tests off
- **THEN** no scheduled test starts, and the dashboard says that no test is scheduled

### Requirement: Show the cost of a schedule

The settings SHALL show how many tests the saved schedule runs in 30 days, and the traffic they would use based on the average of recent completed tests. Without completed tests only the number of tests is shown.

#### Scenario: Hourly tests

- **WHEN** tests run every hour and recent tests used 2.09 GB each
- **THEN** the page shows about 720 tests and 1.5 TB in 30 days

### Requirement: Keep results for a limited time

By default the system SHALL keep every result. An administrator SHALL be able to set a number of days from 1 to 3650. Results older than that SHALL be deleted within an hour, whatever their origin. A running test MUST NOT be deleted.

#### Scenario: Setting that deletes results

- **WHEN** an administrator sets 90 days and 312 results are older
- **THEN** nothing is saved or deleted yet, the page says that 312 results will be deleted for good, and only a second, explicit confirmation saves the setting and deletes them

#### Scenario: Results changed before the confirmation

- **WHEN** more results would be deleted than the confirmation said
- **THEN** the page asks again with the new number

#### Scenario: Setting that deletes nothing

- **WHEN** no result is older than the number of days
- **THEN** the setting is saved without a confirmation

#### Scenario: Results grow old

- **WHEN** the setting is 90 days and a result turns 90 days old
- **THEN** it is deleted within an hour

#### Scenario: Keep everything again

- **WHEN** an administrator chooses to keep everything
- **THEN** no further result is deleted

### Requirement: Save only changes

The schedule and retention sections SHALL enable their Save button only when a value differs from the saved one. Their confirmation for deleting results SHALL keep working as before.

#### Scenario: Nothing changed

- **WHEN** the page opens
- **THEN** the Save buttons of the schedule and retention sections are disabled

#### Scenario: Value changed back

- **WHEN** an administrator changes the schedule and then sets it back to the saved value
- **THEN** the Save button is disabled again
