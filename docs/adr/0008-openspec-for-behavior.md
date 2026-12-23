# 0008. OpenSpec describes behavior, ADRs record decisions

- Status: Accepted
- Date: 2026-12-23

## Context

Coding agents implement most of this project, often in isolated worktrees and without the conversation that led to a change. They need a written contract to follow and to be reviewed against.

## Decision

- Every change in behavior starts as an OpenSpec change: proposal, spec, design when needed, and tasks. The owner approves it before implementation.
- `openspec/specs/` describes what the application does today. Specs are updated when a change is archived.
- `docs/adr/` records decisions that affect the whole project, and why. Specs do not repeat them.
- Whoever delegates an implementation reviews the diff against the spec and runs the checks before accepting it.

## Consequences

- Small fixes that do not change behavior need no OpenSpec change.
- A spec and the code can disagree if a change skips this process. The code review has to check for it.
