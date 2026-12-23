# Tasks

## 1. Server

- [x] 1.1 Replace the filter with `server_id` in the points and `tests` in `servers`, tests first. Verify that the tests pass, including an address with `server`, which is ignored.

## 2. Browser logic

- [x] 2.1 Write the pure functions with tests: slots (default, on, off, limit), their storage, names, series per server, averages, and moving names apart. Verify that `npm test` passes.

## 3. Interface

- [x] 3.1 Use the tones: rename the tokens where they are used, simplify `LineChart`, and add the names at the line ends and the server in the tooltip. Verify that types, Biome, and the token check pass.
- [x] 3.2 Add the server buttons, the text for the limit, and `disabled` in `ToggleChip`. Remove `Select` and its styles. Verify that types, Biome, and the token check pass.

## 4. Integration validation

- [x] 4.1 Run `scripts/validate.sh` and `openspec validate overlay-servers --strict`. Verify that both pass.
- [x] 4.2 Review it in a real browser with imported history and with four servers: both themes, phone, keyboard, equal values, and the remembered choice. Done by the main session, because the data is private.
