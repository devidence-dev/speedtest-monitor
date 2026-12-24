# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Save only changes

The schedule and retention sections SHALL enable their Save button only when a value differs from the saved one. Their confirmation for deleting results SHALL keep working as before.

#### Scenario: Nothing changed

- **WHEN** the page opens
- **THEN** the Save buttons of the schedule and retention sections are disabled

#### Scenario: Value changed back

- **WHEN** an administrator changes the schedule and then sets it back to the saved value
- **THEN** the Save button is disabled again
