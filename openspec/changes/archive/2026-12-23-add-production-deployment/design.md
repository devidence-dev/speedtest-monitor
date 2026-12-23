# Design

## Context

ADR 0002 and ADR 0003 chose one static binary beside the `public/` folder. The homelab runs k3s with ArgoCD, Traefik, and Infisical. Kodama, another Go application of the owner, already runs there with the same pattern: distroless image, SQLite on a host folder, OIDC with Authelia, and shared build workflows. This change copies that pattern and the lessons from its first deployment.

Tried on 2026-12-23 with the current binary in production mode, without root and with a read-only filesystem: it migrates, serves, and answers `/up` for any host name, so probes by address work. Other pages answer 400 for a host that is not in `APP_URL`. Without a trusted proxy, a request that arrived over HTTPS is redirected to `http://`.

A real test with the official CLI passed the same day. The CLI wrote one file, `$HOME/.config/ookla/speedtest-cli.json`. Listing servers also works when `HOME` cannot be written. A test in that situation was not tried.

## Goals / Non-Goals

**Goals:** a deployment that can be repeated from the two repositories, except for the secrets.

**Non-Goals:** high availability. SQLite allows one replica (ADR 0005), so an update stops the application for some seconds.

## Decisions

### Image

- **Three stages:** Node builds the frontend, Go builds the binary with `CGO_ENABLED=0`, and `gcr.io/distroless/static-debian13`, pinned by digest, runs them as user 65532. The files are `/app/speedtest-monitor`, `/app/public`, and `/usr/local/bin/speedtest`.
- **The CLI** comes from Ookla's official address and must match the SHA-256 written in the `Dockerfile`: `5690596c54ff9bed63fa3732f818a05dbc2db19ad36ed68f21ca5f64d5cfeeb7`. That is the archive used in the real test. Ookla publishes no checksum to compare it with, so it proves that the file did not change, not where it came from.
- **The image stays private.** It contains Ookla's CLI, which is not ours to distribute (ADR 0011).
- **Defaults in the image:** `APP_ENV=production`, `APP_BASE_PATH=/app`, `SERVER_HOST=0.0.0.0`, `DATABASE_URL=sqlite:/data/database.sqlite`, `SESSION_DRIVER=database`, `HOME=/tmp`, and logs to stderr. The framework keeps sessions in the cookie by default, and then a copied cookie would still work after signing out. `HOME` is the temporary folder because the CLI accepts its license with a flag at every test, so nothing in it has to be kept.
- **`scripts/check-image.sh`** runs the built image without root, without a network, and read-only. It checks the migration twice, `/up`, the login page with its assets, the version of the CLI, and the stop. It is used by hand and on GitHub.

### Proxy

- **`TRUSTED_PROXIES`** holds networks separated by commas. Empty trusts nobody. An entry that is not a network or address stops the start with a message. `*` is refused: the homelab knows its network, and trusting every caller lets any of them choose the address and protocol the application sees. A fixed network in the code was rejected, because it would describe one cluster.

### Application key

- **The application checks `APP_KEY` itself when it starts in production.** The framework starts without one, as a trial on 2026-12-23 showed, and a missing secret in the cluster would go unnoticed. The check stands beside the one for the Authelia settings in `bootstrap/app.go`.

### GitHub

- **`ci.yml` follows Kodama,** the owner's standard: the shared `ci-go.yml` for Go, secrets, and SonarCloud, and a job for the frontend. A single job with `scripts/validate.sh` was tried first and replaced: it hid which check failed, did not follow improvements of the shared workflow, and had no `CI OK` result.
- **Coverage over all packages:** most tests are in `tests/feature`, so counting each package alone gives 14 % and not 90 %. The shared workflow gets an optional `coverpkg` input for this, which changes nothing for other repositories.
- **A job of its own** builds the image and runs `scripts/check-image.sh`.
- **`deploy.yml`** calls the shared `cd-build-deploy-semver.yml`, started by hand. The first version is `v0.1.0`, given as a custom tag, because the automatic one would be `v0.0.1`.
- **Tests set `DATABASE_URL` themselves.** Today they take it from the local `.env`, which does not exist on GitHub.

### Homelab

- **`kubernetes/internal-apps/speedtest-monitor/`** with `values.yaml` and `externalsecret.yaml`. `internal-apps` holds the owner's own applications and already has the secret to download private images.
- **One replica with `Recreate`,** so two processes never write to the database or measure together.
- **The migration runs in an init container** with the same image. The image reference is written once, as a YAML anchor, because the deployment workflow replaces the tag and digest after the first match.
- **60 seconds to stop,** and `SERVER_SHUTDOWN_TIMEOUT=45`. A test takes about 27 seconds, so an update waits for it in place of recording a failure.
- **Data** in `/data/speedtest-monitor`, owned by 65532 with mode 750, which Kopia reads through its group. The original output of each test holds IP and MAC addresses.
- **Network policy:** unrestricted outgoing traffic, as Speedtest Tracker has. Test servers use other ports than 443, and Authelia is reached through Traefik's port 8443. Incoming traffic comes only from Traefik, by the existing rule.
- **Address:** its own, with Traefik's `lan-only` middleware and no forward-auth, because the application does the login. Speedtest Tracker keeps its address until the next change. The owner decided on 2026-12-23 to retire it on the same day: the application takes over its address, which is also published through the Cloudflare tunnel, so `lan-only` goes away with the move.
- **Resources:** 32 Mi requested and a limit of 256 Mi, with one CPU, as Speedtest Tracker has. The first real tests show if the CPU limit slows the measurement.

### Authelia

- The client from `README.md`, with two callback addresses: the new one, and the one of Speedtest Tracker for the later move. Its secret and digest come from one run of Authelia's own generator with the `rfc3986` characters. A secret made another way failed for Kodama.
- `authorization_policy: two_factor`. Members of `speedtest-admins` become administrators, and every other account can view.

## Risks / Trade-offs

- [The CLI may need something that distroless lacks] → The check runs `speedtest --version` offline, and the first deployed test proves the rest. If it fails, the base becomes `debian:trixie-slim`.
- [Kopia copies the database while it is in use] → Writes happen for an instant at every test, so a damaged copy is unlikely but possible. A task checks that the folder is included and that a restored copy opens.
- [Both applications measure if the owner sets a schedule too early] → The schedule starts empty, and the next change moves it.
- [The secret of the client exists in two places in Infisical] → Rotating it means changing both and restarting both applications.

## Migration Plan

1. The owner pushes this repository, creates the secrets, and registers the Authelia client.
2. The manifests reach the homelab repository first. The image does not exist yet, so ArgoCD reports a failed download until step 3.
3. The owner starts the deployment workflow with `v0.1.0`. It publishes the image and writes its tag and digest to the homelab.

To go back, revert the commit in the homelab. An older version works with the database as long as no migration was added. Speedtest Tracker is not touched.
