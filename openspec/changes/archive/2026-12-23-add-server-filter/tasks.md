# Tasks

## 1. Server

- [x] 1.1 Add the `servers` and `server` props and filter the points, tests first, in `tests/feature/dashboard_test.go`: every scenario of the spec that the server decides, including invalid values such as `abc`, `-1`, and an ID beyond 64 bits. Verify that the tests pass.

## 2. Browser

- [x] 2.1 Add the pure function for addresses with tests, and use it for the range links. Verify that `npm test` passes.
- [x] 2.2 Add the `Select` primitive and the filter next to the range, hidden with fewer than two servers. Verify that types, Biome, and the token check pass.

## 3. Integration validation

- [x] 3.1 Run `scripts/validate.sh` and `openspec validate add-server-filter --strict`. Verify that both pass.
- [x] 3.2 Review it in a real browser with imported history: both themes, phone, keyboard, and range and server together. Done by the main session, because the data is private.
