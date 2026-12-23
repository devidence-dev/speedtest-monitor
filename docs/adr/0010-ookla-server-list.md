# 0010. Find servers through Ookla's public list

- Status: Accepted
- Date: 2026-12-23

## Context

Administrators choose the servers to measure. The Ookla CLI can list servers, but only about ten near the connection, and it cannot search. The website of Speedtest uses a public list that returns 20 and accepts a search by city or provider. Speedtest Tracker uses the same list. It has no documentation or promise of stability.

## Decision

- Use the public list at `www.speedtest.net` to find servers, behind a small interface.
- Only the server contacts it, and only when an administrator opens the settings or searches. The browser never does.
- Treat every failure as "not available". Nothing else depends on the list: tests use the CLI, and known servers are stored.

## Alternatives

- **The CLI's list:** official, but without a search, and a server in another city may be missing from it.
- **Entering a number by hand:** needs no list, but the owner would have to look the number up elsewhere.

## Consequences

- Ookla sees the public address of the connection when the list is requested, as it does in every test.
- If the list changes, adding new servers stops working until it is adapted. Measuring does not.
