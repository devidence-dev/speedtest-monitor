# Spec Delta

## ADDED Requirements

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
