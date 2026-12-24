# access-control Specification

## Purpose
Let only people whom Authelia vouches for see the application, and tell administrators from everyone else.

## Requirements

### Requirement: Every page needs a login

The system SHALL refuse every page and its data to anyone who is not signed in, except the login page, the login itself, the health check, and static files.

#### Scenario: Visitor without a session

- **WHEN** someone who is not signed in opens `/results?page=2`
- **THEN** they are sent to the login page, no result data is sent, and after signing in they arrive at `/results?page=2`

#### Scenario: Session ends while the dashboard is open

- **WHEN** the dashboard refreshes by itself after the session has ended
- **THEN** the browser shows the login page

#### Scenario: Health check

- **WHEN** a monitor requests `/up` without a session
- **THEN** it gets a successful answer without any data about tests or users

### Requirement: Sign in with Authelia

People SHALL sign in only through Authelia. The system SHALL identify a person by the permanent identifier Authelia gives them, and MUST NOT use their name or email address for it.

#### Scenario: First login

- **WHEN** a person signs in for the first time
- **THEN** a user is created with their identifier, username, and role, and a new session starts

#### Scenario: Renamed account

- **WHEN** a known person signs in after their username changed in Authelia
- **THEN** they are the same user, with the new username

#### Scenario: Same username, other person

- **WHEN** a person signs in with a username that another user has, but with a different identifier
- **THEN** they get a user of their own, with a role of their own

### Requirement: Role from the Authelia group

At every login the system SHALL set the role from the groups Authelia reports: `admin` for members of the configured group, by default `speedtest-admins`, and `user` for everyone else. Missing or unreadable groups SHALL mean `user`.

#### Scenario: Member of the group

- **WHEN** a member of `speedtest-admins` signs in
- **THEN** their role is `admin`

#### Scenario: Removed from the group

- **WHEN** an administrator is removed from the group and signs in again
- **THEN** their role is `user`

#### Scenario: Similar group name

- **WHEN** a person is a member of `admins` and `speedtest-admins-old`, but not of `speedtest-admins`
- **THEN** their role is `user`

### Requirement: Sessions end

A session SHALL end after 2 hours without requests and 12 hours after the login, even when the dashboard keeps refreshing. Signing out SHALL end the session at once.

#### Scenario: Dashboard left open

- **WHEN** a dashboard has refreshed every minute for 12 hours since the login
- **THEN** the next refresh leads to the login page

#### Scenario: Sign out

- **WHEN** a person signs out
- **THEN** they see the login page, the old session cookie no longer works, and the browser's back button shows no data

#### Scenario: Sign out from another site

- **WHEN** another site makes the browser send a sign-out request
- **THEN** the request is refused and the person stays signed in

### Requirement: Failed logins are explained

When a login does not succeed, the system SHALL return to the login page with a message that says what to do, and MUST NOT create a session or a user. The message MUST NOT contain technical details or secrets, which go to the log only as far as they hold no secret.

#### Scenario: Login refused or cancelled

- **WHEN** Authelia reports that the person was refused or cancelled the login
- **THEN** the login page says that the login was not completed

#### Scenario: Expired or repeated answer

- **WHEN** the browser returns with an answer that is unknown, expired, or already used
- **THEN** the login page asks to try again

#### Scenario: Authelia not reachable

- **WHEN** Authelia does not answer or answers with an error
- **THEN** the login page says that Authelia is not available, and scheduled tests keep running

#### Scenario: Login not configured

- **WHEN** the settings of the Authelia client are missing
- **THEN** the login page says that the login is not configured, and no page can be reached without a session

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

### Requirement: Explain what signing out does

After a person signs out, the login page SHALL say that they are signed out of the application and may still be signed in to Authelia. It SHALL offer a link that signs them out of Authelia too, say that this affects other applications, and return them to the login page. Signing out MUST NOT end the session of Authelia unless the person uses that link.

#### Scenario: Sign out of the application

- **WHEN** a person signs out
- **THEN** the login page shows the message and the link, and their session of Authelia is untouched

#### Scenario: Sign out of Authelia too

- **WHEN** the person follows the link
- **THEN** their session of Authelia ends, they return to the login page without the message, and signing in asks for their password

#### Scenario: Change accounts

- **WHEN** an administrator signs out of both, and another person signs in with their own account in the same browser
- **THEN** the application shows the other person's name and role

#### Scenario: Not after a sign-out

- **WHEN** a person opens the login page for the first time, reloads it, or is sent there because their session ended
- **THEN** the message is not shown

#### Scenario: Failed login

- **WHEN** a login fails after a sign-out
- **THEN** the login page shows the reason for the failure, and not the message about signing out
