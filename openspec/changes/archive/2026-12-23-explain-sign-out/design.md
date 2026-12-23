# Design

## Context

ADR 0006 made the application a client of Authelia, and `add-authelia-login` left signing out of Authelia out of scope. Authelia 4.39 publishes no `end_session_endpoint`, so the standard sign-out of OpenID Connect is not available. It has its own page, `/logout`, which accepts a return address in `rd`.

Tried on 2026-12-23 with Authelia 4.39.28 in an isolated container and Chromium: `/logout?rd=https://speedtest.example.com/login` ended the session of Authelia and returned to that address. With an address outside its cookie domain, it ended the session and stayed on its own page.

## Decisions

- **Ask instead of doing it.** Going to Authelia's page at every sign-out was rejected: whoever leaves this application would also be signed out of the others that rely on the same session, without having asked for it.
- **The message stands on the login page,** where every sign-out ends. A second button in the header was rejected, because the difference between two sign-out buttons is hard to see before using one.
- **`Destroy` flashes a mark, and `Create` turns it into one prop,** `autheliaLogoutURL`: the address after a sign-out, and null at any other time. The page shows the message only when the prop is there. The mark lasts for one page, so the message is gone after a reload and after returning from Authelia.
- **`authelia.Client.LogoutURL(returnTo)`** builds the address from `AUTHELIA_URL`, beside the other addresses of Authelia. The return address is `APP_URL` with `/login`, never something from the request.
- **"May still be signed in":** the application cannot see the session of Authelia, which can have ended on its own.
- **A normal link, not an Inertia one,** because it leaves the application. The message is an `output` element, not an alert: nothing failed.

## Risks / Trade-offs

- [`/logout?rd=` is part of Authelia's pages, not of a standard] → If it changes, the link still leads to Authelia, and signing out of the application does not depend on it.
- [Kodama and other applications with a session of their own stay signed in] → The text speaks of applications that rely on Authelia's session, and promises nothing about others.
