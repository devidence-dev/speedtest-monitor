# Tasks

## 1. Reusable parsing

- [ ] 1.1 Export the CLI output parser as `speedtest.ParseResult` and add a `Measurement` method that fills a `models.Result`; make `Tester` use it. Verify that the existing tests pass without changing their assertions.

## 2. Import

- [ ] 2.1 Write tests in `tests/feature/import_test.go` for every scenario in `specs/tracker-import/spec.md`. Build the source database in `t.TempDir()` with invented values (documentation IP ranges only). Verify that they fail because the importer does not exist.
- [ ] 2.2 Implement `importer.Import` as described in `design.md`. Verify that the tests that call it pass.
- [ ] 2.3 Add the `results:import` command and register it in `bootstrap/app.go`. Verify that the command tests pass, including a missing time zone, `Local`, an unknown zone, and a missing file.
- [ ] 2.4 Document the command in `README.md`, including mounting the source read-only, and update its Status section. Verify by review.

## 3. Integration validation

- [ ] 3.1 Run `gofmt -l`, `go vet ./...`, and `go test -race ./...` in Docker. Verify that all are clean.
- [ ] 3.2 Import a copy of the real database twice into a new database. Verify the counts, the first and last dates, and three results against the source. Done by the main session, not by a delegated agent, because the data is private.
- [ ] 3.3 Run `openspec validate add-tracker-import --strict`. Verify that it passes.
