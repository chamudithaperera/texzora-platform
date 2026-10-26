# Texzora on the existing MThreads Lightsail instance

This deployment adds the currently implemented corporate website, restaurant marketing/demo website, admin application, Spring Boot API, and a fresh PostgreSQL 16 database. It does not implement the future tenant POS product or copy local database records automatically.

## Isolation contract

- Fixed directory: `/home/deploy/texzora`; fixed Compose project: `texzora-prod`.
- Database volume: `texzora-prod_postgres_data`. No host database port, fixed container names, host networking, shared MThreads volumes, or shared application network.
- Websites: `127.0.0.1:3100`, `:3101`, `:3102`; API and DB are internal.
- Existing `/home/deploy/mthreads`, `mthreads-prod`, PostgreSQL 15, secrets, ports and GitHub workflow are not edited.
- No global container cleanup, Docker installation/restart, automatic proxy installation, or `down -v` is performed.
- Container memory caps total about 2.4 GiB. The first deployment requires at least 3 GiB **available** RAM and 8 GiB free disk. These conservative checks are not a load-capacity guarantee. Check sustained MThreads load before launch. Use another instance if the shared host has insufficient headroom.
- Docker daemon access is privileged. Compose separation avoids operational collisions; it is not a security boundary against a compromised deployment account.

## Observed server and selected proxy (26 October 2026)

Read-only SSH inspection of `16.61.209.209` found x86_64, 7.6 GiB RAM with about 4.7 GiB available, 131 GiB free disk, and no service on ports 80/443 or 3100–3102. MThreads is running as described above. UFW already permits 80/443. AWS Lightsail's external firewall still needs public connectivity verification. Capacity is a point-in-time observation.

Because no existing Nginx/Caddy is installed, the selected deployment uses the optional **Caddy container** in this Compose project. It is not started by the initial deployment. After DNS is correct, run:

```bash
cd /home/deploy/texzora
bash deployment/activate-https.sh 16.61.209.209
```

This checks all three domains, refuses occupied 80/443 ports, validates Caddy configuration, starts only the Texzora proxy, and tests public HTTPS. Caddy obtains and renews certificates automatically. The Nginx instructions further below are an alternative for hosts already using Nginx; do not install Nginx alongside this proxy. If DNS records use Cloudflare proxying, use DNS-only records for this initial validation.

## 1. Back up and inspect before installing anything

Create a Lightsail manual snapshot. Back up the actual live MThreads PostgreSQL database and copy that backup outside the instance. If its live container matches the repository configuration, this exports it without changing it:

```bash
umask 077
mkdir -p "$HOME/mthreads-backups"
docker exec mthreads-prod-postgres sh -c 'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$HOME/mthreads-backups/mthreads-before-texzora.dump"
```

Confirm the dump is nonempty, validate it with the matching `pg_restore --list`, and preferably test a restore to a separate temporary database. Never restore over MThreads to test. Back up the MThreads environment file, encryption keys and proxy configuration securely as well. A snapshot restore affects the whole instance; it is not the routine Texzora rollback procedure.

Read-only inspection:

```bash
free -h
df -h
docker stats --no-stream
docker ps --format 'table {{.Names}}\t{{.Ports}}\t{{.Status}}'
sudo ss -ltnp
uname -m
docker compose version
```

Inspect the existing web server. If a Docker container already owns port 80/443, do not install a second listener or stop that container blindly. The supplied proxy examples assume host-installed Nginx and need adaptation for any other topology.

## 2. Create a separate deployment directory

Use the existing SSH user that already has working Docker access; replace `ubuntu` if necessary. Do not rerun the MThreads bootstrap script or recursively change `/home/deploy` ownership.

```bash
sudo install -d -m 750 -o ubuntu -g ubuntu /home/deploy/texzora
```

Copy `compose.prod.yml` and the deployment scripts from this repository into that directory, preserving the `deployment/` subdirectory. Create `.env` from `deployment/production.env.example`, owned by the deployment user, mode 600. The GitHub workflow uploads Compose and scripts later but intentionally does not generate your application secrets.

Required `.env` values:

- `GHCR_OWNER=chamudithaperera` (lowercase).
- `IMAGE_TAG`: the full commit SHA deployed; the script supplies it for the first release and saves it on success.
- Unique `DATABASE_PASSWORD`; generate a long random value, e.g. `openssl rand -hex 32`.
- `ENCRYPTION_KEY`: generate once with `openssl rand -base64 32`; preserve permanently and securely off-server.
- Bootstrap email and unique password (16–72 characters).
- SMTP values for admin recovery/invitations. Empty SMTP values will not deliver mail.
- Optional corporate contact settings: Resend key, verified sender and recipient; Upstash REST settings for a shared contact rate limiter. The corporate contact form remains disabled until Resend values are supplied. Its configuration now reads runtime secrets, so no secret build arguments are needed.

Use `.env` syntax; single-quote values containing `$`, `#` or spaces to avoid interpolation surprises. Never `source` this file or print fully resolved Compose configuration to workflow logs.

Keep `TRUSTED_PROXY_CIDRS` empty until the actual proxy network has been checked. That conservative default may group backend requests under one rate-limit address. To enable per-client backend limits, identify the Texzora network CIDR after creation and configure it only if the supplied proxy overwrites the client-IP header and no bypass reaches the frontend. Do not trust arbitrary internet forwarding headers.

## 3. Private GHCR image pulls

The workflow publishes five packages: `texzora-pos`, `texzora-api`, `texzora-website`, `texzora-restaurant`, `texzora-admin`, using GitHub's job token. It sends a temporary read-capable job token over verified SSH for deployment. That Docker login uses **only** `/home/deploy/texzora/.registry`, leaving the existing MThreads registry login untouched. The temporary login file is deleted after deployment. No long-lived package token is required in repository secrets.

If GitHub denies package access, grant this repository Actions access under each package's settings. For manual recovery after the job token expires, authenticate in a Texzora-specific Docker config with an authorized `read:packages` token; never overwrite MThreads' default registry login.

## 4. Add Texzora GitHub Actions repository secrets

In the Texzora repository → Settings → Secrets and variables → Actions:

| Secret | Value |
|---|---|
| `VPS_HOST` | Confirmed Lightsail static IP/hostname |
| `VPS_USER` | Existing deployment SSH user, e.g. `ubuntu` |
| `VPS_PORT` | SSH port, usually `22` |
| `VPS_SSH_KEY` | A dedicated Texzora SSH private key; public half installed for that user |
| `VPS_KNOWN_HOSTS` | Verified SSH known-hosts record for this host and port |

Generate a dedicated key on your trusted local machine with `ssh-keygen -t ed25519 -f texzora-actions -C texzora-github-actions`. Keep the private half out of this repository. Add the `.pub` line to the server user's `~/.ssh/authorized_keys` with directory mode 700 and file mode 600. A separate key improves rotation; it does not reduce the OS privileges of the selected user.

Obtain the host fingerprint from trusted Lightsail browser SSH (`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`). Compare it with a locally obtained `ssh-keyscan -p 22 HOST` record before putting that verified record into `VPS_KNOWN_HOSTS`. A scan alone does not authenticate a server. Nonstandard ports use `[HOST]:PORT` in the record. The workflow requires strict host-key verification.

Do not expose DB ports to GitHub runners. SSH must be reachable by the selected GitHub runner under your existing firewall policy; do not disable the firewall. If hosted runner addressing is unsuitable, use an approved runner with stable egress rather than opening unnecessary application ports.

## 5. Run the first GitHub deployment

Publish these deployment files to the default branch first. Every push to **main** now verifies, builds immutable images and deploys **texzora-prod** automatically. Pull requests and other branches do not deploy. Manual dispatch remains available for recovery or build-only runs. Open Actions → **Deploy Texzora to Lightsail** → Run workflow → select the intended branch. Leave **Build images** and **Deploy** checked for a normal release. For preparation while awaiting a server snapshot, uncheck Deploy to build images only. You may later deploy the same commit with Build images unchecked after confirming all five images were published successfully.

It verifies frontend lint/types/tests and backend tests against an isolated CI database, builds linux/amd64 images for the inspected x86_64 host on GitHub, publishes immutable commit-SHA tags, uploads only Texzora's Compose/scripts, then deploys `texzora-prod`. All image builds must succeed before deployment begins. The shared Lightsail server does not run npm or Maven builds.

The deployment script checks ports/capacity, pulls images before updating services, makes a Texzora DB dump on subsequent deployments, waits for health checks and tests each local website plus API rewrites. It never starts or restarts MThreads. No live MThreads smoke test is hardcoded because its actual URLs and credentials must be confirmed.

View status without printing secrets:

```bash
cd /home/deploy/texzora
docker compose --env-file .env -p texzora-prod -f compose.prod.yml ps
docker compose --env-file .env -p texzora-prod -f compose.prod.yml logs --tail=100 api
```

First deployment creates an empty Texzora DB and runs Flyway migrations. Import existing Texzora data separately if required, using a tested backup and compatible schema. Existing MThreads data is never imported or migrated.

## 6. DNS, existing proxy and HTTPS

Point only these intended DNS A records to the existing Lightsail static IP after checking for current services:

- `texzora.cloud` → 127.0.0.1:3100 through proxy
- `restaurantpos.texzora.cloud` → 127.0.0.1:3101 through proxy
- `admin.texzora.cloud` → 127.0.0.1:3102 through proxy

Do not alter MThreads records. Do not add an AAAA record unless IPv6 routing is configured and tested. DNS records use the **public static IP**, not the localhost addresses above.

For a verified host-installed Nginx setup, start with `nginx.http.conf.example` in a new site file. Preserve all existing/default sites. Test `sudo nginx -t`, then reload. With valid public DNS and port 80 reachable, issue one certificate per domain, matching the supplied HTTPS paths:

```bash
sudo certbot --nginx -d texzora.cloud
sudo certbot --nginx -d restaurantpos.texzora.cloud
sudo certbot --nginx -d admin.texzora.cloud
sudo certbot renew --dry-run
```

Use the existing certificate tooling if different. Do not blindly install or upgrade packages on the production host. `nginx.https.conf.example` shows final routing if configuring certificates manually; do not load it before its certificate files exist. If Nginx runs in Docker, localhost means that proxy container; these host-installed templates cannot be copied unchanged.

Keep only the required public HTTP/HTTPS and existing SSH/application rules. No new public 3100–3102, 5432 or API 8080 firewall rules are needed. The chosen Caddy proxy publishes only 80/443. Admin secure cookies require HTTPS for login.

## 7. Verify, back up, and recover

Check all three public sites, admin CSRF and username/email + password login, restaurant demo submission, plans, real recovery email and corporate contact delivery if configured. Test MThreads login and a core ride/admin flow before and after. Watch shared host RAM, CPU, disk and response times under traffic. The current code is a platform/admin plus marketing sites; it is not a completed live tenant POS application.

After confirming initial admin access, remove the three `BOOTSTRAP_ADMIN_*` entries from the private `.env` and recreate only the API:

```bash
docker compose --env-file .env -p texzora-prod -f compose.prod.yml up -d --no-deps api
```

Create a scheduled database backup using the deployment user:

```cron
17 2 * * * /bin/bash /home/deploy/texzora/deployment/backup.sh >> /home/deploy/texzora/backups/backup.log 2>&1
```

This runs at the **server's** timezone; check it before scheduling. Copy backups to private off-instance storage, monitor failures, verify restore regularly, and apply retention only after offsite copies are confirmed. The script does not delete backups or upload anywhere automatically. Preserve the `.env` encryption key separately with access controls. A `pg_restore --list` check validates archive readability, not full recovery.

`releases/current` and `releases/previous` record successful image tags. If an update fails, inspect Texzora status/logs first; partial service updates are possible. Pulling failure leaves running containers untouched. Schema changes may already have happened if API startup began. No automatic application or DB rollback is attempted. For a schema-compatible previous image, set `IMAGE_TAG` to `releases/previous` and run Compose up with the same project and file. Keep that tag in `.env` after recovery. Otherwise plan a Texzora-only DB restore with a maintenance window. Never restore MThreads or the entire instance just to roll back Texzora.

Never run global pruning or `docker compose down -v` in this setup. Review disk use as image releases and backups accumulate.


## Automatic main-branch releases

Pushes to `main` trigger `.github/workflows/deploy-lightsail.yml`: checks must pass before images build; all image builds must succeed before production updates. The deployment concurrency group serializes releases without cancelling an in-progress deployment. Existing Texzora DB backup, strict SSH host verification, health checks and isolation from MThreads remain in place. Failed checks/builds leave the running release untouched. Check the Actions run after pushing; a push alone is not confirmation of a successful rollout.

The production Caddyfile serves company, product marketing and admin domains. Restaurant access is `https://restaurantpos.texzora.cloud/<slug>`. The marketing app forwards restaurant paths and `/_pos` assets to the private POS service (`POS_INTERNAL_URL=http://pos:3003`). Marketing assets use `/_marketing`; public marketing APIs remain unchanged. The existing product certificate covers all paths; no wildcard DNS, wildcard certificate, on-demand TLS or TLS permission endpoint is used. Existing wildcard DNS records are unused and need not be changed for this release.

An already-enabled Texzora proxy is validated, reconciled and reloaded after app health checks on each deployment. The proxy joins the private API network solely to consult certificate permissions; the API remains unexposed on host ports. A failed validation preserves the running proxy and prevents recording a successful release. Initial deployments still do not enable the HTTPS proxy automatically. See [Caddy on-demand TLS](https://caddyserver.com/on-demand-tls) for the permission-check mechanism.

### POS cash release and database roles

Deployment backs up the database, starts/checks `db`, privately provisions `texzora_runtime`, and runs `docker compose --profile migration run --rm --no-deps migrate`. That one-off API image uses `--migrate-only` and owner credentials; the long-running API uses restricted credentials with Flyway disabled. Do not copy owner credentials into the API service. `DATABASE_RUNTIME_PASSWORD` is generated once and stored atomically in the private mode-600 `.env`; retries retain it. The script is uploaded by the GitHub deployment workflow. Never print this file or its credentials. Role/migration errors stop the release before application replacement. Preserve the runtime role during restore, or provision it before restoring grants and running migrations.

Owners now sign in directly to `https://restaurantpos.texzora.cloud/<slug>/pos`. New restaurants begin with an empty menu; owners add categories/items before selling. No live demonstration sales are created during deployment checks.
