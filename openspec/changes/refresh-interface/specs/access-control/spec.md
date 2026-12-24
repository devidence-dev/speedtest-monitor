# Spec Delta

## MODIFIED Requirements

### Requirement: Show who is signed in

Every page except the login and error pages SHALL show a button with the first letter of the username. Pressing it SHALL open a panel with the username, the word "Admin" for administrators, and a button to sign out. The username SHALL have its own line, and "Admin" SHALL stand below it. The panel SHALL close with Escape, with a click outside it, and when the page changes. Escape SHALL return the focus to the button. The button SHALL be one press away on a phone.

#### Scenario: Administrator

- **WHEN** an administrator opens the account panel on the dashboard
- **THEN** the panel shows their username and the word "Admin"

#### Scenario: Long username

- **WHEN** the username is wider than the panel
- **THEN** it is cut with an ellipsis, and its full text is available as the title of the element

#### Scenario: Viewer

- **WHEN** a person with the role `user` opens the account panel
- **THEN** the panel shows their username and no "Admin" word

#### Scenario: Closing with the keyboard

- **WHEN** the panel is open and the reader presses Escape
- **THEN** the panel closes and the focus returns to the account button

#### Scenario: Closing by a click outside

- **WHEN** the panel is open and the reader clicks outside it
- **THEN** the panel closes

#### Scenario: Page change

- **WHEN** the panel is open and the reader opens another page
- **THEN** the panel closes

#### Scenario: Phone

- **WHEN** the page is shown on a phone
- **THEN** the navigation is on a second row, and the account button is still in the bar
