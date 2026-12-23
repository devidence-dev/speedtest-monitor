# Tasks

## 1. Permissions

- [x] 1.1 Add the ability, the middleware, and the group for administrators, and extend the route test to viewers. Verify that it fails for an action outside the group.

## 2. Server

- [x] 2.1 Split `Tester` into starting and measuring, and add `POST /tests`, tests first: every server-side scenario of `manual-testing`, and that the lock is free after success, failure, a panic, and a database error. Verify that the existing tests pass.
- [x] 2.2 Add `ookla.ServerList` with tests against a local server: normal answer, search, empty, error status, invalid JSON, too large, too slow, and entries without number or name. Verify that no test contacts Ookla.
- [x] 2.3 Add the settings page data and the changes of servers, tests first, for every scenario. Verify that they pass.
- [x] 2.4 Add the schedule with its validation and cost, tests first, for every scenario and a daylight saving change. Verify that they pass.
- [x] 2.5 Add the retention with its confirmation and hourly deletion, tests first, for every scenario, the exact limit, imported results, and a running test. Verify that they pass.

## 3. Interface

- [x] 3.1 Build the form primitives and the settings page. Verify that types, Biome, and the token check pass.
- [x] 3.2 Add "Test now", the choice of server, and the faster refresh to the dashboard, and the link to the settings. Verify that types, Biome, and the token check pass.
- [x] 3.3 Update `README.md`. Verify by review.

## 4. Integration validation

- [x] 4.1 Run `scripts/validate.sh` and `openspec validate add-administration --strict`. Verify that both pass.
- [x] 4.2 Review it in a real browser with a simulated CLI: all forms with their errors, the confirmation, a viewer, both themes, a phone, and the keyboard. Done by the main session.
- [x] 4.3 Run one real test with the Ookla CLI, started by hand. Uses about 2 GB, and needs the owner's permission to download the CLI.
