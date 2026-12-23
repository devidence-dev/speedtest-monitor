# Design

## Context

ADR 0006 chose OIDC with the framework's Social Login. A trial against a fake provider confirmed the flow, the group claim, and that a repeated answer is refused. The framework reads the identity from the userinfo endpoint and sends the client secret in the request body. No instance is deployed, so migrations can still change.

## Goals / Non-Goals

**Goals:** closed by default, so a new route is protected without anyone remembering it.

**Non-Goals:** policies for administrator actions. They come with the first such action. Until then the role is stored and shown.

## Decisions

- **Routes:** `auth.Authenticate` wraps a group with every page. Outside it are only `GET /login`, `GET /auth/authelia/redirect`, and `GET /auth/authelia/callback`. `/up` and static files are served before the routes. `POST /logout` is inside. The handlers live in `handlers/sessions`.
- **A login page with a button,** not an immediate redirect to Authelia. With a redirect, signing out would sign the person in again, because the Authelia session is still active.
- **Provider** `authelia`, registered in `bootstrap/app.go` from `AUTHELIA_URL`, `AUTHELIA_CLIENT_ID`, and `AUTHELIA_CLIENT_SECRET`, with the fixed paths `/api/oidc/authorization`, `/api/oidc/token`, and `/api/oidc/userinfo` and the scopes `openid profile groups`. The email address is not requested, because nothing uses it. `AUTHELIA_ADMIN_GROUP` defaults to `speedtest-admins`. OIDC discovery was rejected: it needs Authelia at startup, for three paths that do not change.
- **User:** `id`, `subject` (unique), `username`, `role`, and timestamps. The existing `users` migration is rewritten. `AuthPassword` and `AuthRememberToken` return an empty string, and logins are never remembered.
- **Role:** a pure function from the raw claims and the group name to `admin` or `user`, by exact comparison. It accepts only a list of strings.
- **Session limits:** 2 hours idle is the framework's `SESSION_LIFETIME`. For the 12 hours, the login stores its time in the session, and a small middleware after `auth.Session` ends an older session, or one without that time. The limit cannot come from idle time, because the dashboard refreshes every minute.
- **Errors:** the callback turns each error of the framework (`ErrDenied`, `ErrInvalidState`, `ErrNotConfigured`, `*ProviderError`) into a short message on the login page. Provider errors are logged by their reason.
- **Browser:** the shared prop `auth.user` holds `username` and `role` only. Inertia's history encryption is on and cleared at sign-out. The header shows the username, a `Badge` for administrators, and a form that posts to `/logout`. On a phone they move to the line below the bar, next to the status.
- **Tests** use the framework's `FakeSocial` and `ActingAs`. A helper in `tests` returns a client that is signed in, used by the existing page tests.
- **Development** needs an Authelia client whose allowed addresses include `http://localhost:8000/auth/authelia/callback`. A switch that turns the login off was rejected, because it could reach production.

## Risks / Trade-offs

- [Anyone with an Authelia account can view] → Intended. Who may use the client at all is decided in Authelia with its `authorization_policy`.
- [A removed administrator keeps the role for up to 12 hours] → Accepted. Deleting the row in `sessions` ends it at once.
- [The framework does not check the ID token or a nonce] → Accepted in ADR 0006: the identity comes from Authelia over HTTPS with `state` and PKCE.
- [Behind the proxy the cookie must be marked secure] → The deployment sets `SESSION_SECURE_COOKIE=true` and `APP_URL`.
