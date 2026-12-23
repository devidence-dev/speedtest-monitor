# 0011. Private distroless image with the official Ookla CLI

- Status: Accepted
- Date: 2026-12-23

## Context

The application needs the Ookla CLI at run time. The CLI is a static program from Ookla with its own license, and it is not in the Debian repositories. ADR 0002 showed that the application itself needs nothing but its binary and the `public/` folder.

## Decision

- Build one image with the binary, `public/`, and the CLI on `gcr.io/distroless/static-debian13`, pinned by digest. It runs as user 65532 with a read-only filesystem.
- Download the CLI from Ookla's official address while building, in a fixed version with a fixed SHA-256.
- Publish the image only as a private package.
- Publish versions by hand, with the shared workflow that the owner's other applications use.
- Build for `linux/amd64` only.

## Alternatives

- **An image with a shell, such as `debian:trixie-slim`:** easier to inspect, but larger and with programs that nothing uses. It is the fallback if the CLI does not run on distroless.
- **Download the CLI when the container starts:** keeps it out of the image, but every start would depend on Ookla's site and need a writable place for a program.
- **Another client for the same servers:** an open license, but its results would differ from the imported history.

## Consequences

- The image must not be made public while it contains the CLI. Someone else can build it from the `Dockerfile`.
- A new version of the CLI needs a new checksum and a real test before it is used.
- The container has no shell. Commands such as the import run through the binary.
