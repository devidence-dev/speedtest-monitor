# 0006. OIDC login with Authelia and group-based roles

- Status: Accepted
- Date: 2026-12-23

## Context

Authelia is already the identity provider. There are two ways to integrate it: forward-auth at the proxy, or an OIDC client in the application. Users and roles are needed.

## Decision

- The application is an Authelia OIDC client and uses `laravel/go`'s Social Login, which allows registering custom providers and includes `state` and PKCE.
- The client requests only the scopes `openid profile groups`. The email address is not requested because nothing uses it.
- There are no local passwords.
- The user is identified by Authelia's `sub`, not by name or email.
- Sessions end after 2 hours idle (`SESSION_LIFETIME`) and after 12 hours from login regardless of activity, so a group change takes effect the same day even when the dashboard keeps refreshing.
- The role is computed on each login from Authelia's groups:

| Role | Permissions |
|---|---|
| `admin` | View, run tests, select servers, and change schedule and retention |
| `user` | View |

- Requests from other sites that could change something are refused before a session starts. The framework refuses them too, but its answer replaces the session cookie.
- Permissions are enforced on the server with policies. Hiding a button is not enough.

## Alternatives

- **Forward-auth:** requires almost no code, but the application trusts proxy headers and its port must never be reachable through another path.

## Consequences

- If Authelia is unavailable, no new users can log in. Scheduled tests keep running.
- A group change takes effect on the next login.
- A client must be registered in Authelia and its secret stored outside the repository.
- The framework sends the secret in the request body. The Authelia client must use `token_endpoint_auth_method: client_secret_post`.
- The framework does not use `nonce` or read the ID token with custom providers. It gets the identity and groups from the userinfo endpoint, using the token received directly from Authelia. This is accepted because the connection uses HTTPS and the flow is protected with `state` and PKCE.

## Verified

Test from 2026-12-23 against a fake OIDC provider: login creates the session, the group assigns the role, removing the group removes the role on the next login, and a replayed callback is rejected with 403.

In the homelab, on the same day, with the real Authelia: a member of `speedtest-admins` gets the role `admin`, and another account gets `user` and is refused the settings.
