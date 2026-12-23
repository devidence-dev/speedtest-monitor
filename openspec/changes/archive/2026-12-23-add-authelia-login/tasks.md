# Tasks

## 1. Users and roles

- [x] 1.1 Rewrite the `users` migration, the model, and the factory, and remove the sample seeder. Verify that `migrate` works on an empty database and that the tests build.
- [x] 1.2 Write the role function with tests: member, no member, similar names, different case, missing groups, and groups that are a string, a number, or a mixed list. Verify that they pass.

## 2. Login

- [x] 2.1 Protect all routes and add the signed-in test helper, tests first. Include a test that lists every registered route and fails when one outside the allowed list answers a visitor without a session. Verify that the existing tests pass with the helper.
- [x] 2.2 Add the provider, the redirect, the callback, and the logout, with a test for every scenario of the spec that the server decides. Verify that they pass.
- [x] 2.3 Add the 12-hour limit with tests that move the clock: refreshing every minute, just before, and just after. Verify that they pass.

## 3. Interface

- [x] 3.1 Build the login page with its messages, and add the user, the role, and the sign-out button to the header. Verify that types, Biome, and the token check pass.
- [x] 3.2 Update `.env.example`, `README.md` (settings, the Authelia client, development), and ADR 0006 (scopes, the 12-hour limit). Verify by review.

## 4. Integration validation

- [x] 4.1 Run `scripts/validate.sh` and `openspec validate add-authelia-login --strict`. Verify that both pass.
- [x] 4.2 Run the whole flow in a real browser against a local provider: first login, return to the requested page, both roles, each error, sign-out with the back button, a session that ends while the dashboard is open, both themes, and a phone. Done by the main session.
- [x] 4.3 Sign in through the real Authelia with an administrator and with another user. Needs the owner, the group `speedtest-admins`, and the client in Authelia.
