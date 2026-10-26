> Phase 3 activation update: owner invitations now open the restaurant subdomain at `/activate#token=...`. Password creation happens there and returns to that restaurant’s login page. The admin-domain activation endpoint is retired (410). See [RESTAURANT-POS.md](RESTAURANT-POS.md) for migration, compatibility, routing and verification details. Older Phase 2 descriptions below describe the original release.

# Restaurant POS marketing and Texzora administration

Implementation handoff — 26 October 2026. Nothing has been deployed and no DNS records have been changed.

## Repository structure and changes

```text
apps/
  website/                 Existing texzora.cloud site; original product functionality retained
  restaurant-website/      Restaurant marketing site, port 3001
    src/app/page.tsx        Hero, eight feature sections, setup, pricing, FAQ, contact, footer
    src/app/previews.tsx    Original React/SVG software concepts; explicitly illustrative
    src/app/interactive.tsx Mobile navigation, published pricing, persistent demo form
  admin/                   Administration site, port 3002
    src/app/[[...path]]/    Route entry for all administration screens
    src/app/admin-app.tsx  Session login, layout, overview, systems, clients
    src/app/client-wizard.tsx Six-step transactional onboarding and receipt
    src/app/modules.tsx    Client details, plans, subscriptions, leads, audit, users, settings
packages/ui/               Shared tokens, logo, fields, buttons, badges, headings, empty states, API client
services/platform/         Spring Boot 3.5.16 / Java 17 / Security / JPA / PostgreSQL / Flyway
  src/main/java/cloud/texzora/platform/
  src/main/resources/db/migration/
  src/test/java/cloud/texzora/platform/PlatformIntegrationTest.java
compose.yml                Local PostgreSQL; optional complete application stack
.env.example               Unpopulated environment reference
scripts/dev-platform.sh    Load local .env and start API
deployment/               Container build and example HTTPS ingress
.github/workflows/verify.yml CI frontend checks plus real PostgreSQL integration tests
```

The initial checkout had an existing change to `apps/website/next-env.d.ts`. The new applications do not import or modify the main site's functional components. Next.js can regenerate `next-env.d.ts` during verification. Workspace scripts, lockfile and ignore rules were extended for the new packages. Generated Java `target/` files are excluded.

The full added/modified source file inventory is in [FILE-MANIFEST.md](FILE-MANIFEST.md).

## Visual reference and reuse

The supplied attachment contained the brief only, with no separate screenshot. The reference was therefore the actual website source and its saved `artifacts/texzora-solutions-gallery-desktop.jpg` screenshot. Shared styling follows Geist / Geist Mono, the original transparent Texzora wordmark and its exact crop, navy `#0b1e42`, primary `#2563eb`, gray `#f7f8fa` panels, quiet borders, 6–10px corners, tight headings, monospace uppercase labels, gentle movement and reduced-motion support. The existing site stays independent of the new small shared UI package. Muted operational text has stronger contrast for readability.

Marketing previews are original React/SVG components. They show sample menus, bills, kitchen tickets, floor layouts, inventory, roles, reporting and branch concepts. These are labelled illustrations, not tenant data. No stock photos, invented company details, testimonials or customer counts were added.

## Screens and behavior

- Restaurant `/`: responsive navigation; hero software preview; eight capability cards; four setup steps; published monthly/annual pricing; FAQ; validated request-demo form; ecosystem footer.
- Admin `/`: email/username + password authentication, password visibility, loading/errors, recovery/reset, owner activation and authenticated overview. Seven real aggregate metrics, a 14-day registration chart, recent clients/events and upcoming expirations. Empty databases show empty states.
- `/systems`: Restaurant POS management; HR and Retail placeholders marked Coming Later.
- `/systems/restaurant-pos`: working Overview, Clients, Add Client, Plans, Subscriptions, Activities and Settings tabs.
- `/clients`: server search, status filtering, sorting and pagination; view/edit, suspend, reactivate and archive.
- `/clients/new`: restaurant profile and optional logo; separate owner identity; debounced slug availability; plan, dates and allowances; expiring activation link; review and transactional create. Receipt shows tenant ID, reserved hostname, plan, account and provisioning state.
- `/clients/:id`: Overview, Owner & Users, Subscription, Activity, Security and Settings. Regenerate one-time owner invitations; edit profile/account state. Sales and orders are explicitly unavailable.
- `/subscriptions`: plan assignment, cycle/status/dates/allowances and manual renewal. Contracted subscription price is captured separately from later plan edits; saving a subscription deliberately applies the selected plan's current price.
- `/leads`: real website requests, search/status filters, notes, lifecycle changes and prefilled restaurant onboarding. Conversion links the resulting tenant atomically and supports retries.
- `/activities`: real event timeline with search and event filters. Client details show affected-client activity.
- `/users`: create internal administrators with passwords, roles and enable/disable controls. Support is read-only. You cannot disable yourself.
- `/settings`: persistent platform name, support email and onboarding notes. Infrastructure boundaries are informational.

Restaurant tenants have `PREPARED_FOR_PHASE_3` provisioning status, even if their administrative account is reactivated. There is no cashier/POS application, tenant deployment or fake usage feed in this phase.

## Local development

Requirements: Node.js 22+, npm, Java 17+, Maven 3.9+, PostgreSQL 14+ (compose uses 16). Docker is optional if a local database is available.

```sh
npm ci
cp .env.example .env
```

Fill `.env` privately. Set a strong database password, a persistent encryption key (`openssl rand -base64 32`), and your initial administrator's email/password. Use a 16–72 character bootstrap password. These values are not production defaults. Keep populated `.env` files out of Git.

```sh
# With Docker running:
docker compose up -d db

# Separate terminals, from the repository root:
./scripts/dev-platform.sh
npm run dev:restaurant
npm run dev:admin

# Existing main website:
npm run dev
```

Open `http://localhost:3001` and `http://localhost:3002`. The API listens on `8080`. `COOKIE_SECURE=false` is needed for local HTTP. Production requires `true` and HTTPS.

Both frontend rewrites use `API_INTERNAL_URL`, default `http://127.0.0.1:8080`; optional examples are in each new app. Next.js production rewrites capture this address at build time, so rebuild when changing it. The marketing app exposes only public API rewrites. The admin app exposes the authentication and protected API paths; authorization is always enforced by Spring.

Bootstrap creates one internal admin only if the administrator table is empty. Afterwards, remove bootstrap credentials from the environment. Later admins are added through the authenticated Admin Users screen. No frontend authentication bypass or credentials in localStorage are used.

All seeded Starter/Professional/Business/Enterprise plans are private drafts. Proposed monthly amounts are LKR 4,900 / 9,900 / 17,900 / Contact Sales; annual prices are intentionally unset. Activate a plan to use it for internal onboarding. A public price requires **Active + Public visibility + Explicit price publication**. Do not publish the proposed amounts without the business owner's approval.

For a demo flow, submit the public form, sign in using your configured admin username/email and password, open Leads, and use Start onboarding. The wizard copies relevant lead details and completes the missing restaurant, subscription and owner fields. Owner activation links appear once after commit; share them securely. They expire in 24 hours and only their hashes are stored. Replacement links invalidate earlier unused activation links. Activation sets the owner's password; it does not log the owner into admin or create a live POS.

## Required environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | JDBC PostgreSQL URL; local default `jdbc:postgresql://localhost:5432/texzora` |
| `DATABASE_USER`, `DATABASE_PASSWORD` | Database credentials |
| `ENCRYPTION_KEY` | Required Base64 encoding of 32 random bytes; encrypts stored TOTP secrets with AES-GCM; preserve securely |
| `COOKIE_SECURE` | `true` by default; `false` only for local HTTP |
| `ADMIN_URL` | Canonical administrator origin, used in recovery links |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | One-time initial admin provisioning |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_AUTH`, `MAIL_FROM` | Recovery email transport; configure and verify before production |
| `TRUSTED_PROXY_CIDRS` | Optional comma-separated allowlist of isolated ingress/Next proxy IP ranges; empty ignores all forwarded client IPs |
| `PORT` | API port, default 8080 |
| `API_INTERNAL_URL` | Frontend build/dev upstream, set separately in each frontend or build arguments |
| `TEST_DATABASE_URL`, `TEST_DATABASE_USER`, `TEST_DATABASE_PASSWORD` | Disposable integration database; tests truncate their tables |

The recovery endpoint always returns the same eligibility-safe response. It sends a 30-minute reset link only when a matching enabled identity and `MAIL_FROM` are configured. Failed delivery invalidates the token. SMTP failure is not reported as account existence. Reset revokes existing JDBC sessions. Real SMTP delivery could not be verified without mail configuration; it must be exercised in staging. The current owner invitation handoff is an administrator copying the one-time link, rather than automated owner email.

## API inventory

All endpoints use JSON. Successful responses contain resource objects/arrays, paginated `{items,total,page}`, or explicit operation receipts. Failures use `{message}` with 400 validation, 401 unauthenticated, 403 forbidden/CSRF, 409 conflicts, 429 rate limit or a safe 500 message.

| Method / route | Behavior |
| --- | --- |
| `GET /api/health` | Service liveness |
| `GET /api/public/plans` | Only active, visible, explicitly published plans/prices; no draft fields |
| `POST /api/public/leads` | Validated persistent demo request, honeypot, elapsed-time check, durable rate limit |
| `GET /api/auth/csrf` | Session-backed CSRF token |
| `POST /api/auth/login` | Verify email/username and password; rotate and authenticate session; audit login |
| `GET /api/auth/me` | Current authenticated admin identity and role |
| `POST /api/auth/logout` | Invalidate session and remove cookie |
| `POST /api/auth/recover` | Eligibility-safe recovery request and configured SMTP delivery |
| `POST /api/auth/reset` | Consume single-use, unexpired admin reset token; revoke sessions |
| `POST /api/auth/activate` | Consume owner activation token; hash chosen password |
| `GET /api/admin/overview` | Actual metrics, registration history, recent clients/events, expirations |
| `GET /api/admin/systems` | Restaurant POS and future-product states |
| `GET /api/admin/clients` | Search/status/sort/direction/page/size |
| `GET /api/admin/slugs/:slug` | Normalize/check valid, nonreserved, unique slug |
| `POST /api/admin/clients` | Transactional provisioning; requires `Idempotency-Key` |
| `GET /api/admin/clients/:id` | Profile, membership, subscription, activity |
| `PUT /api/admin/clients/:id` | Version-checked profile update |
| `POST /api/admin/clients/:id/status` | Suspend, reactivate, archive or prepare |
| `POST /api/admin/clients/:id/invitation` | Replace owner invitation; one-time token receipt |
| `GET, POST /api/admin/plans` | Read/create subscription plans |
| `PUT /api/admin/plans/:id` | Version-checked pricing, limits, order, status/publication update |
| `GET /api/admin/subscriptions` | Actual subscriptions |
| `PUT /api/admin/subscriptions/:id` | Version-checked assignment, dates, cycle, trial, allowances and status |
| `GET /api/admin/leads` | Search and status filtering |
| `PUT /api/admin/leads/:id` | Version-checked lifecycle status and notes |
| `POST /api/admin/leads/:id/convert` | Provision restaurant and atomically link lead; idempotency key required |
| `GET /api/admin/activities` | Search, event `type`, optional `tenantId` |
| `GET, PUT /api/admin/settings` | Allowlisted persistent settings |
| `GET, POST /api/admin/users` | Super-admin-only administrator listing/creation |
| `POST /api/admin/users/:id/status` | Enable/disable another administrator |

Protected reads require an enabled internal `SUPER_ADMIN` or `SUPPORT` identity. All mutations require `SUPER_ADMIN`. Administrator accounts are rechecked on each privileged request, so disable/role changes invalidate old access. Mutations require Spring's CSRF token in `X-CSRF-TOKEN`; the unauthenticated public demo endpoint is deliberately exempt and independently protected against spam. Production cookies are host-scoped with no shared cookie domain. Localhost ports share a cookie jar during local development; use separate local hostnames if testing strict host isolation.

Authentication and lead rate counters are persistent PostgreSQL buckets, with hourly cleanup. Auth has both per-identity and per-IP checks. In production, ingress must overwrite `X-Texzora-Client-IP` and the API must trust only the private Next/ingress network; otherwise all users behind Next share the fallback proxy IP limit. Never enable forwarded-IP trust on an API reachable directly from the Internet. See `deployment/nginx.conf.example` for header overwrites. Legacy TOTP secrets remain encrypted for data compatibility but are no longer used for sign-in; passwords use BCrypt cost 12, one-time tokens use SHA-256 digests, and raw credentials/tokens are omitted from entity JSON and activity metadata. Activation/reset links use URL fragments to avoid sending tokens in initial page request logs.

## Database and transactional boundaries

Flyway `V1__platform.sql` creates:

- `admin_identity` (internal identities; password authentication; roles)
- `tenant` (restaurant profile; unique slug; retry key and fingerprint; provisioning state)
- `owner_identity`, `owner_membership` (separate restaurant identities and tenant-scoped memberships)
- `branch`, `hostname_reservation` (primary branch; globally unique reserved hostname)
- `plan`, `subscription` (draft/publication controls; limits; contracted price; billing dates)
- `lead`, `audit_event`, `one_time_token`, `platform_setting`, `rate_bucket`
- `spring_session`, `spring_session_attributes` (durable server sessions)

`V2__identity_constraints.sql` strengthens required identities, tenant references, date/status/role constraints and subscription expiry indexing. Foreign keys, slug/hostname/email/username uniqueness and optimistic versions enforce persistence rules. Admin and owner emails are unique within their respective identity tables and do not imply cross-role access.

One transaction saves tenant/profile, primary branch, owner/membership, subscription, hostname reservation, one-time invitation and audit events. A failure anywhere rolls everything back. A retry with the same key and identical normalized request returns the prior tenant without reissuing a token. Changed payloads with a reused key conflict. Concurrent attempts at the same hostname cannot create two tenants. Lead conversion joins the same transaction. It is possible to resend an invitation later without reprovisioning.

MRR is the monthly equivalent of active, date-valid contracted subscriptions, not collected revenue or a payment processor report. Annual amounts are divided by 12. No sales, orders, transactions or POS usage are fabricated. Subscription renewal/status transitions are manual in this phase.

## Checks and browser verification

```sh
npm run lint
npm run typecheck
npm test
npm run build

# Use a dedicated disposable PostgreSQL database, never a production database.
TEST_DATABASE_URL=jdbc:postgresql://localhost:5432/texzora_test \
TEST_DATABASE_USER=texzora TEST_DATABASE_PASSWORD=YOUR_TEST_PASSWORD \
mvn -f services/platform/pom.xml verify
```

Default integration-test URL is `jdbc:postgresql://127.0.0.1:55432/texzora_test`; override as above for your installation. Tests use a fixed **test-only** encryption key and test-only identities. They truncate the selected database's application tables before each case. CI supplies an isolated PostgreSQL 16 service.

Verification results and screenshot inventory are recorded in `docs/PLATFORM-VERIFICATION.md`. Browser QA uses an isolated local `texzora_preview` database, never production records. Local QA identities/demo requests are not migration seeds.

## Deployment preparation

No deployment command has been executed. Docker configuration is supplied for review; the host Docker daemon was unavailable, so the container builds are not runtime-verified.

For an approved future environment: configure production secrets privately; provision PostgreSQL and backups; build the two Next apps with their private API upstream; start the Spring API; front both apps with HTTPS at their named domains. `docker compose --profile apps up --build` builds the optional complete stack. It binds the frontend ports to loopback and keeps the API on the compose network. Set `COOKIE_SECURE=true`, canonical `ADMIN_URL`, SMTP values and an appropriate isolated proxy allowlist. Remove bootstrap credentials after initial setup. Do not expose PostgreSQL or the API directly to the public Internet.

The Nginx example only covers the two new apps and does not replace the existing texzora.cloud virtual host. TLS files must be supplied by the deployment environment. Flyway owns migrations; Hibernate validates rather than altering the schema. Preserve the encryption key, database and backup material across releases. Avoid logging request bodies or fragment tokens. The `API_INTERNAL_URL` is build-time configuration for Next rewrites.

## Phase 3 integration points

1. Implement **one** tenant-aware Restaurant POS application, with hostname resolution against active reservations and server-enforced owner memberships/tenant identity on every query. Do not infer authorization from an arbitrary client-supplied tenant ID. Do not create repositories or deployments per restaurant.
2. Configure wildcard DNS and a certificate specifically covering `*.restaurantpos.texzora.cloud`. A `*.texzora.cloud` certificate does not cover nested restaurant hostnames. DNS/TLS changes need separate approval.
3. Connect POS login to the separate owner identities, enforce subscription allowances/permissions, and establish the tenant runtime lifecycle. Current admin sessions must never grant owner/POS access implicitly.
4. Add real menu/order/kitchen/inventory/staff/reporting workflows. Replace marketing concepts only with verified product capabilities. Sales/usage dashboards remain unavailable until then.
5. Add payment-provider integration, automatic billing/renewal/expiry jobs and invoice rules if required. Current subscription management is manual and MRR is contractual.
6. Establish production SMTP monitoring and any automated invitation delivery.
7. At larger scale, move remaining small administrative aggregate/filter lists into paginated/aggregated database queries, and apply retention/export policy to leads and audit records. This is a functioning initial administration release, not a claim of completed production capacity/security certification.

Administrator sign-in uses email or username plus password. There is no authenticator challenge or MFA endpoint. Existing MFA columns are retained to avoid a destructive database migration. CSRF, rate limits, secure sessions, password hashing and role checks remain active.
