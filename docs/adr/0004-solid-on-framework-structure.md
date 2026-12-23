# 0004. SOLID on top of the framework structure

- Status: Accepted
- Date: 2026-12-23

## Context

The design must follow SOLID principles. `laravel/go` already defines a folder structure and a way to register services.

## Decision

Use the framework's structure, without adding another architecture on top:

| Folder | Responsibility |
|---|---|
| `handlers/` | Receive the request, call the logic, and respond. No business logic. |
| Domain packages, such as `speedtest/` | Business logic and external integrations. |
| `services/` | Create dependencies at startup and wire them together. No implementations. |
| `models/` | Data and persistence. |
| `jobs/` | Background work. |
| `policies/` | Who can do what. |

Business logic depends on small interfaces when talking to something external, such as the Ookla CLI or the server list. Interfaces are not created for internal code with a single implementation.

Tests are written before the logic.

## Consequences

- The code follows the framework's documentation, so it is easier to understand and upgrade with its guides.
- The application depends directly on the framework. An upgrade may touch more files than with an isolated architecture.
- Tests for domain packages can replace the CLI and network with fake implementations.
