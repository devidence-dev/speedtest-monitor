# Proposal

## Why

Signing out ends the session of the application, but not the one of Authelia, which other applications share. The next click on "Sign in with Authelia" lets the person in without a password, so signing out looks broken, and changing accounts does not work. The first use in the homelab showed it.

## What Changes

- After signing out, the login page says that the person is signed out of Speedtest Monitor and may still be signed in to Authelia.
- The same message offers a link to sign out of Authelia too. It warns that this affects other applications, and returns to the login page.

Out of scope: signing out of Authelia automatically, a second button in the header, choosing an account at login, and a message when a session ends by itself.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `access-control`: explains what signing out does, and offers to sign out of Authelia.

## Impact

`handlers/sessions/sessions.go`, `authelia/authelia.go`, the login page, and their tests. No new settings or dependencies, no schema change, and nothing to change in Authelia. `access-control` comes from `add-authelia-login`, so that change is archived first.
