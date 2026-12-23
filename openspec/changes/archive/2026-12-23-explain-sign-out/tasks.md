# Tasks

- [x] 1.1 Add `LogoutURL` with tests: the return address is escaped, and a trailing slash in `AUTHELIA_URL` changes nothing. Verify that they pass.
- [x] 1.2 Mark the sign-out and give the login page its prop, tests first: after a sign-out, after a reload, at a first visit, after an expired session, and after a failed login. Verify that they pass.
- [x] 1.3 Show the message and the link on the login page. Verify that types, Biome, and the token check pass.
- [x] 1.4 Run `scripts/validate.sh` and `openspec validate explain-sign-out --strict`. Verify that both pass.
- [x] 1.5 Review it in a real browser against a real Authelia in a container: both scenarios of signing out, a change of accounts, both themes, a phone, and the keyboard. Done by the main session.
