# 0002. Use `laravel/go` with a pinned version

- Status: Accepted
- Date: 2026-12-23

## Context

The project is written in Go. `laravel/go` provides routing, ORM, migrations, sessions, social login, scheduler, and frontend. It is in beta: its documentation warns that pre-1.0 versions may introduce breaking changes. Between December 2 and December 22, 2026, it published six releases, from v0.1.0 to v0.5.0.

## Decision

- Use `laravel/go` as the foundation for the entire application.
- Pin the exact version in `go.mod`. The starting point is v0.5.0, which requires Go 1.27 or higher.
- Upgrade deliberately every two or three releases, or when the stable release comes out, following the upgrade guide for each version.

## Verified

Test from 2026-12-23 with v0.5.0 and Go 1.27.5, inside Docker:

- The SQLite driver uses `modernc.org/sqlite` and compiles with `CGO_ENABLED=0`.
- The binary is 36 MB and the test image is 52 MB. At idle it used about 13 MB of memory.
- It runs in an empty image, non-root, with a read-only filesystem except for the data volume.

## Consequences

- Automated dependency updates must not change this version.
- Each upgrade may require code changes. Business logic tests are the safety net.
