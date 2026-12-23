# Proposal

## Why

The application runs only from its source on a developer's machine. To replace Speedtest Tracker it needs an image with the Ookla CLI, a way to publish versions, and a place in the homelab behind Authelia.

## What Changes

- Add a production image: the binary, the compiled frontend, and the official Ookla CLI 1.2.0. It runs without root and with a read-only filesystem, and writes only to its data volume and a temporary folder.
- Trust the proxy networks named in a setting, so links, redirects, and cookies use `https`. Without the setting no proxy is trusted, as today.
- Add checks on GitHub with the owner's shared Go workflow, for the frontend, and for the image, which is tested without a network.
- Add a manual workflow that publishes a version and updates the homelab, with the owner's shared workflows.
- Add the manifests to the homelab repository: application, secrets, network policy, and an address reachable only from the local network.
- Sign in through the real Authelia as an administrator and as a viewer. This closes task 4.3 of `add-authelia-login`.

The application starts without a schedule, so it does not measure at the same time as Speedtest Tracker, which keeps running.

Out of scope: the final import, the move to the address of Speedtest Tracker and its removal (the next change), access from the internet, images for other processors, automatic releases, and metrics.

## Capabilities

### New Capabilities

- `deployment`: how the application runs as a container, behind a proxy, and when it is stopped or updated.

### Modified Capabilities

None.

## Impact

New `Dockerfile`, `.dockerignore`, `scripts/check-image.sh`, and `.github/workflows/`; `bootstrap/app.go`, `tests/tests.go` (tests stop depending on a local `.env`), `README.md`, and ADR 0011. In the homelab repository: a new application directory, a secret store, and a network policy. No new Go or npm dependencies and no schema change.

The owner has to push this repository, which is still empty on GitHub, give it access to the runner, create the secrets, and register the Authelia client.
