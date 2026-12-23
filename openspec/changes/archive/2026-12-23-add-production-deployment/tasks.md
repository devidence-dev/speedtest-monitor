# Tasks

## 1. Application

- [x] 1.1 Set `DATABASE_URL` in `tests.New`. Verify that `go test ./...` passes in a checkout without `.env`.
- [x] 1.2 Add `TRUSTED_PROXIES`, tests first: empty, one and several networks, an invalid one, `*`, a trusted and an untrusted sender, and the secure cookie. Verify that they pass.
- [x] 1.3 Refuse to start in production without `APP_KEY`, tests first. Verify that the message names the setting, and that development and tests still start without one.

## 2. Image

- [x] 2.1 Add the `Dockerfile` and `.dockerignore`. Verify that the build works, and that it fails with a wrong checksum.
- [x] 2.2 Add `scripts/check-image.sh` for every scenario that needs no network, including the missing key, the data folder that cannot be written, and the absence of local files. Verify that it passes, and that it fails for an image that runs as root.
- [x] 2.3 Update `README.md` with the image, its settings, and the generator for the client secret. Verify by review.

## 3. GitHub

- [x] 3.1 Add `ci.yml` with the checks, the image, and SonarCloud. Verify with actionlint.
- [x] 3.2 Add `deploy.yml`. Verify its inputs against the shared workflow.
- [x] 3.3 Run `scripts/validate.sh` and `openspec validate add-production-deployment --strict`. Verify that both pass.

## 4. Homelab manifests

- [x] 4.1 Add the application, its secret, the secret store, and the network policy. Verify with `helm template` that the image, the anchor, and the security settings are rendered as intended.
- [x] 4.2 Run the replacement of the shared workflow on a copy of `values.yaml`. Verify that only the tag and digest of this application change, in both containers.

## 5. Steps of the owner

- [x] 5.1 Push this repository, and give it access to the self-hosted runner and to Infisical. Verify that the checks pass on GitHub.
- [x] 5.2 Generate the client secret and the application key, store them in Infisical, and register the client with both callback addresses. Verify that Authelia starts with the new configuration.
- [x] 5.3 Commit and push the homelab, and start the deployment with `v0.1.0`. Verify that the published package is private and the application is healthy in ArgoCD.

## 6. Validation in the homelab

- [x] 6.1 Sign in with an administrator and with another account. Verify the role of each, and that the second one cannot open the settings. Closes task 4.3 of `add-authelia-login`.
- [x] 6.2 Start one real test, outside the full hour. Verify that its speeds are close to those of Speedtest Tracker, and that nothing ran by itself. Done on 2026-12-23: 1431 and 728 Mbps, against medians of 1436 and 719. Nothing ran by itself until the owner set a schedule, less than an hour after the deployment, so the planned two hours were not observed. The first scheduled test started on time at 18:00.
- [x] 6.3 Restart the application during a second real test. Verify that the result is recorded. Uses about 2 GB, and needs the owner's permission.
- [x] 6.4 Verify that the address does not answer from outside the local network, that Kopia includes the data folder, and that a restored copy of the database opens.
