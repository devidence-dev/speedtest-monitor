# Proposal

## Why

Anyone who reaches the server can see the history of the connection. The application cannot be deployed, and actions such as starting a test cannot be added, until it knows who is using it and what they may do.

## What Changes

- Require a login for every page. People sign in with Authelia, and there are no local passwords.
- Give each person a role at every login: members of the group `speedtest-admins` are administrators, and everyone else can only view.
- Show who is signed in, their role, and a button to sign out.
- End a session after 2 hours without use, and after 12 hours in any case, so a change of group takes effect the same day.
- **BREAKING** for development: the server needs the settings of an Authelia client to be usable.

Out of scope: actions that need the administrator role (starting tests, choosing servers, settings), a page to manage users, signing out of Authelia itself, other identity providers, and the deployment.

## Capabilities

### New Capabilities

- `access-control`: who may enter, how they identify themselves, and which role they get.

### Modified Capabilities

None.

## Impact

`routes/web.go`, `bootstrap/app.go`, `models/user.go` and its migration, new `handlers/sessions`, a login page, the page header, `.env.example`, `README.md`, and ADR 0006. The sample user factory changes and the sample seeder is removed. Every existing feature test has to act as a signed-in user. No new dependencies.
