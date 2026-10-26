# Phase 3 implementation tracker

## Current delivery

**Milestone 1 is in progress, not complete. Milestones 2–9 remain unimplemented.**
The repository now contains a working foundation for restaurant owner login and a tenant-bound workspace. It does not yet implement restaurant transactions, menu operations, kitchen, payments, stock, printers, or reporting. It must not be presented as a complete POS or production-ready release.

### Integration inventory

- One existing Spring Boot service: `services/platform`. No second identity provider, backend, tenant registry, or restaurant-specific deployments.
- Existing `tenant`, `hostname_reservation`, `owner_identity`, `owner_membership`, `subscription`, `plan`, and `branch` records are reused. Flyway V3 adds tenant ownership to activation tokens without recreating existing records.
- Super Admin creates a restaurant with a manually chosen slug and returns a canonical `activationUrl` and `expiresAt` through the existing provisioning transaction. New links open the restaurant’s `/activate#token=...` page. The owner creates a password there, returns to `/`, then signs in using the assigned username/email. Delivery is copy link only; no email is sent and MFA is not required. Existing expiry, hashing, rate limiting and replay prevention remain in place.
- Existing unique constraints arbitrate provisioning races. Existing `PREPARED_FOR_PHASE_3` tenants can authenticate when their owner is activated and subscription is valid. This legacy marker is accepted for the foundation only; it does **not** imply operational readiness. No tenant is automatically promoted to READY.
- Original company/product websites and admin screens are preserved.

### Implemented routes and API

`apps/restaurant-pos` is one independent Next.js app, port 3003. `/` renders loading, unavailable, restaurant login, or authenticated owner workspace states. `/activate` provides password creation and confirmation, clears the fragment token from browser history, and keeps it only in memory. Branches come from the authenticated tenant. The branch selector has no operational effects yet. There are no fake sales or decorative operational modules.

| Method | API | Behavior |
| --- | --- | --- |
| GET | `/api/v1/pos/context` | Exact reserved hostname, tenant lifecycle and subscription validation; public restaurant name, slug and logo only |
| GET | `/api/v1/pos/auth/csrf` | Existing Spring session-backed CSRF mechanism |
| POST | `/api/v1/pos/auth/activate` | Tenant-bound, one-use password creation; no authenticated session; returns success for redirect to restaurant login |
| POST | `/api/v1/pos/auth/login` | Owner password and tenant membership check; rotates session; records tenant-scoped login audit |
| GET | `/api/v1/pos/me` | Rechecks hostname, account, subscription and membership; returns owner role and tenant branches |
| POST | `/api/v1/pos/auth/logout` | CSRF-protected session invalidation |

Same-origin proxy `/api/v1/pos/[...path]` forwards only this namespace to the existing Spring service. It validates the incoming hostname and mutation Origin, ignores forwarded host/IP headers, and sends a validated hostname in the upstream Host header. Configure ingress to accept only canonical hostnames and keep Spring inaccessible from the Internet. The base marketing hostname is rejected; a single restaurant label is required. HTTPS terminates at trusted ingress.

### Authentication and isolation

Spring Security has a separate POS filter chain; existing admin authorization remains intact. Session principal is `pos:<immutable tenant UUID>:<owner UUID>` with authority `ROLE_POS_OWNER`. POS access never accepts admin authority as owner membership. The server rechecks membership, owner activation, tenant status and subscription dates/status on each authenticated data request. No client tenant ID is used to establish access. Tenant-scoped JPQL supplies branch data.

The browser receives only `TEXZORA_POS_SESSION`, host-only, HTTP-only, SameSite=Lax, Secure when configured. The BFF maps that cookie to the existing backend JDBC session cookie, keeping the admin browser cookie separate even during local port-based development. Passwords use existing BCrypt cost 12. Tokens are not stored in localStorage. Login uses persistent per-IP and per-tenant/identity rate buckets. Until trusted client-IP forwarding is implemented for this BFF, the backend proxy IP conservatively shares an IP bucket.

No new operational pooled tables or RLS policies exist yet. Operational tables must add tenant and branch ownership, scoped repository methods, non-bypass runtime DB role and transaction-local RLS context with pool-reuse tests before they ship. Current registry access is deliberately platform-level; do not claim database-wide RLS isolation.

### Local commands

```sh
npm ci
# Existing configured development database/backend:
POS_DOMAIN=restaurantpos.localhost POS_PUBLIC_PROTOCOL=http POS_PUBLIC_PORT=3003 \
COOKIE_SECURE=false ./scripts/dev-platform.sh
# Separate terminal:
POS_DOMAIN=restaurantpos.localhost POS_PUBLIC_PROTOCOL=http npm run dev:pos
```

Use `http://<registered-slug>.restaurantpos.localhost:3003`. On systems without wildcard localhost resolution, add an explicit hosts entry. New reservations use the configured `POS_DOMAIN`. To generate working local invitation links, supply `POS_DOMAIN=restaurantpos.localhost POS_PUBLIC_PROTOCOL=http POS_PUBLIC_PORT=3003` to Spring and `POS_DOMAIN=restaurantpos.localhost POS_PUBLIC_PROTOCOL=http` to the POS frontend. Existing production reservations are never rewritten by this configuration.

Owner activation is through the restaurant-domain link copied from the admin creation receipt or client Security tab. Sign into the admin app, activate a development plan, provision a restaurant with your own owner email/username and a manual slug, securely open the returned restaurant activation link, choose and confirm a password, then sign in at the restaurant root. No production or hardcoded demo credentials are shipped.

```sh
npm run lint
npm run typecheck
npm test
npm run build
# Destructive integration suite: dedicated disposable database ONLY.
TEST_DATABASE_URL=jdbc:postgresql://127.0.0.1:55433/texzora_phase3_test \
TEST_DATABASE_USER=texzora mvn -f services/platform/pom.xml test
```

### Deployment preparation

Build with `npm run build -w @texzora/restaurant-pos`; start using `npm run start -w @texzora/restaurant-pos`. Configure runtime `API_INTERNAL_URL`, matching `POS_DOMAIN` in both services, `COOKIE_SECURE=true` in Spring and `POS_PUBLIC_PROTOCOL=https` in the frontend. Reuse the existing platform database credentials, encryption key, SMTP, session expiry, backups and Flyway process described in PLATFORM.md. Never expose the API or database publicly.

Route only `*.restaurantpos.texzora.cloud` to this app, retain `restaurantpos.texzora.cloud` on the marketing app, and reject unrecognized Host values at ingress. Operator must provision wildcard DNS to approved ingress and TLS covering this exact nested wildcard: `*.texzora.cloud` does not cover it. Preserve original Host through the ingress; strip caller forwarding headers. No DNS, certificates, remote pushes or deployments were performed. Docker/Compose, CI image build, Caddy and Nginx wildcard routing examples are prepared. Container runtime deployment, real wildcard certificate/DNS, monitoring, restore and rollback exercises remain pending.

### Remaining milestone tasks

1. **Milestone 1:** owner password recovery UI; device/session listing/revocation; admin temporary-password flow; explicit lifecycle provisioning checks; transactional hostname change/history/session revocation; trusted proxy client-IP handling; safe subscription owner exception policy; logo/shared-brand integration; broader responsive/touchscreen verification of future modules; session pool/revocation coverage; deployment wiring. Login uses username/email and password. MFA is not required, per the user’s scope decision on 26 October 2026; it is not a production acceptance gate. Password hashing, CSRF protection, rate limiting, session expiry and tenant authorization remain required.
2. **Milestone 2:** saved setup wizard, editable restaurant settings, branches within plan limits, employee identities/invitations, custom RBAC, branch assignments, permission-aware navigation. Current foundation only supports existing OWNER memberships.
3. **Milestone 3:** categories/items/variants, modifier groups, exact-decimal ingredients/conversions, versioned recipes and prices, archive behavior, historical snapshots.
4. **Milestone 4:** durable idempotent orders, explicit preparation/payment transitions, tables/floors, kitchen incremental tickets, tenant-authenticated SSE/WebSockets, transactional outbox.
5. **Milestone 5:** exact-decimal tender/allocation/refund ledgers, permissioned voids/discounts, cash shifts/reconciliation, durable receipt jobs/attempts/acknowledgment/reprints. Hardware printing requires an authenticated local bridge/agent and real-device acceptance testing; no printer transport exists yet.
6. **Milestone 6:** append-only stock ledger, recipe/modifier consumption once per configured stage, concurrency control, receiving/purchasing/waste/transfers/reversals.
7. **Milestone 7:** real dashboard/report aggregates and reconciliation, customers/privacy, multi-branch operation, authorized exports, actual admin usage counters. Login audit exists; aggregated POS usage does not.
8. **Milestone 8:** independently entitled signed QR tables/orders, flood controls, loyalty, delivery adapters. No third-party payment/delivery provider is connected.
9. **Milestone 9:** mandatory two-tenant 30-step E2E acceptance scenario; full security matrix; pool reuse/RLS tests; mobile/touch/keyboard and reconnect QA; performance tests; backup/restore/rollback; deployment and hardware validation.

### Consistency requirements for future milestones

All money and ingredient arithmetic must use BigDecimal/PostgreSQL NUMERIC. Server-priced order lines must snapshot prices, recipe versions, modifier ingredient effects, taxes and discounts. Payments, refunds, inventory movements and cash movements need immutable ledger history and unique operation keys. Order commit and durable outbox entries must be atomic; asynchronous side effects may retry without creating another payment/order/stock deduction. Preparation and financial state must remain separate. Full offline sales stay disabled until durable drafts/queue, idempotency, conflict handling and reconciliation are implemented. No offline card acceptance or legal tax-invoice compliance is claimed.

## Verification record — 26 October 2026

- Workspace lint: passed for admin, restaurant POS, restaurant marketing and company website. The initial new-screen lint failure was corrected before the successful run.
- Workspace TypeScript checks: passed for all four applications.
- Existing website tests: 6 passed.
- Workspace production builds: passed for all four applications.
- Spring integration suite: 21 passed, 0 failed/skipped, using a newly initialized PostgreSQL 14 cluster on port 55433 and disposable `texzora_phase3_test` database. No production database was accessed. Existing schema migrations applied and Hibernate validation passed.
- New integration path exercises admin provisioning, existing owner activation, POS password login, durable JDBC cookie reuse, tenant branch retrieval, invalid/unknown/base host rejection, forwarded-host spoof rejection, wrong password, CSRF rejection, two-tenant session mismatch, admin/POS authority separation and live suspension checks. Initial harness failures were fixed by reusing JDBC cookies and ordering the deliberate session-invalidating admin rejection last; the final full suite passed.
- Responsive browser, touchscreen, accessibility, real SMTP, real wildcard DNS/TLS, printer hardware, payment providers and the full operational E2E flow have **not** been verified. They remain acceptance gates, not completed capabilities.


## Restaurant-domain activation update — 26 October 2026

Creation, lead conversion and invitation regeneration return `activationUrl` and `expiresAt`; `activationToken` remains for compatibility with existing API consumers while the database stores only token hashes. The admin displays/copies only the server-issued URL. Idempotent create retries return the existing tenant without exposing another invitation; use explicit regeneration for a replacement while the owner is INVITED. Active owners cannot be given another activation invitation to overwrite their password.

`POST /api/v1/pos/auth/activate` accepts `{token,password}`. Password length is validated as **12–72 UTF-8 bytes** on both client and server, and the client checks confirmation. Activation locks the identity before the token, matching regeneration’s lock order; it validates purpose, expiry, unused state, tenant binding, owner membership and invited status, then atomically stores the BCrypt hash, marks ACTIVE, consumes the token and records a tenant-scoped audit event. The browser replaces the page with `/?activated=1`; the root displays “Password created. Please sign in.” and clears that flag to `/`. No authenticated session is issued until a separate successful login.

Flyway V3 backfills legacy OWNER_ACTIVATION tokens only for identities with exactly one OWNER membership, invalidating ambiguous/unassociated tokens. Admin reset tokens are unchanged. The retired `/api/auth/activate` returns 410 and the old admin activation view directs users to request a replacement restaurant-domain link. Deploy API, admin and POS together; operators should regenerate old admin-domain invitations. Existing owners, passwords, memberships and tenant IDs remain intact.

The BFF validates exact restaurant hosts and mutation Origins, allowlists routes, and uses Node HTTP/HTTPS transport to preserve the validated Host through the internal connection. Native fetch was replacing custom Host on this runtime, so a socket-backed proxy regression test now verifies the actual transmitted header, cookie mapping and rejection boundaries. Caller forwarding headers never establish tenant identity.

Deployment preparation adds `pos` to local/production Compose, the manual CI image matrix and loopback health checks at port 3103. Nginx wildcard examples preserve Host to the POS app; the base product domain still routes to marketing. The optional `deployment/Caddyfile.pos.example` snippet for Caddy’s stock image uses an operator-provided wildcard certificate: set `POS_TLS_DIR` to a private directory containing `fullchain.pem` and `privkey.pem` for `*.restaurantpos.texzora.cloud` before enabling its HTTPS profile. Certificate issuance/renewal remains the operator’s responsibility; no DNS provider or certificate automation is implied. The new frontend adds 384 MiB to configured container limits; capacity and real container startup require operator verification before deployment.

Verification:
- PostgreSQL integration suite: **25 passed**, including tenant-bound activation, expiry, replacement, UTF-8 limits, concurrent activation with one winner, username/email login, unauthenticated post-activation state and migration compatibility in an isolated schema.
- POS unit/proxy tests: **4 passed**, including a real local HTTP upstream to verify Host preservation, Origin rejection, endpoint allowlisting, and admin/POS cookie separation. Existing website suite: **6 passed**.
- Real Next-to-Spring HTTP smoke workflow on disposable `texzora_activation_preview`: **12 checks passed** for activation/login/logout, wrong-password/token rejection, cross-tenant access and cookie isolation.
- Activation/login browser checks at **360, 390, 768, 1024 and 1440 px**: no horizontal overflow; card sizes 328/358/460/460/460px; 48px action buttons. Password visibility control, keyboard focus, return-to-login navigation, success message cleanup to `/`, and browser login reaching the authenticated owner workspace checked. Screenshots are under ignored `artifacts/activation/`. Client password confirmation/byte validation is unit-tested; credential creation is exercised through the backend/HTTP tests rather than browser password entry.
- Workspace lint/typechecks/builds and deployment configuration/shell checks pass; deployment script simulation tests: **6 passed**. No real DNS, TLS installation, production rollout or remote push occurred.


## Live subdomain routing correction — 26 October 2026

Restaurant activation previously failed with NXDOMAIN because the restaurant wildcard DNS record and TLS routing were not active. Production routing now uses Caddy on-demand HTTPS: only an exact `hostname_reservation` belonging to a provisioned, non-archived tenant is approved by `GET /api/public/pos/tls-authorization?domain=...`. Unknown, foreign, nested and wildcard-literal hosts return 403. Suspended/expired restaurants can retain HTTPS to display access errors; POS authorization still denies business access. Only one `*.restaurantpos` DNS A record is needed for current/future tenants. Each registered hostname gets its own automatically managed certificate, following [Caddy’s documented on-demand pattern](https://caddyserver.com/on-demand-tls). No third-party DNS API secrets are required.

The production proxy configuration overrides the earlier manual-wildcard-certificate preparation notes above. The existing three public sites retain their routes. Deployments now validate and reload an already-enabled proxy after applications are healthy; the API remains private. Tests cover certificate permission boundaries and proxy validation/reload failure ordering. Activation tokens are not consumed by routing or page-load checks.
