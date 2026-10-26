# Phase 3 implementation tracker

## Current delivery

**Milestone 1 is in progress, not complete. Milestones 2–9 remain unimplemented.**
The repository now contains a working foundation for restaurant owner login and a tenant-bound workspace. It does not yet implement restaurant transactions, menu operations, kitchen, payments, stock, printers, or reporting. It must not be presented as a complete POS or production-ready release.

### Integration inventory

- One existing Spring Boot service: `services/platform`. No second identity provider, backend, tenant registry, or restaurant-specific deployments.
- Existing `tenant`, `hostname_reservation`, `owner_identity`, `owner_membership`, `subscription`, `plan`, and `branch` records are reused. No migration is needed for this foundation.
- Super Admin continues to create a restaurant with a manually chosen slug and return a one-use activation token through its existing provisioning transaction. Existing activation screen and endpoint set the owner password. Existing expiry, token row locking, hashing, rate limiting and replay prevention remain in place.
- Existing unique constraints arbitrate provisioning races. Existing `PREPARED_FOR_PHASE_3` tenants can authenticate when their owner is activated and subscription is valid. This legacy marker is accepted for the foundation only; it does **not** imply operational readiness. No tenant is automatically promoted to READY.
- Original company/product websites and admin screens are preserved.

### Implemented routes and API

`apps/restaurant-pos` is one independent Next.js app, port 3003. `/` renders loading, unavailable, restaurant login, or authenticated owner workspace states. Branches come from the authenticated tenant. The branch selector has no operational effects yet. There are no fake sales or decorative operational modules.

| Method | API | Behavior |
| --- | --- | --- |
| GET | `/api/v1/pos/context` | Exact reserved hostname, tenant lifecycle and subscription validation; public restaurant name, slug and logo only |
| GET | `/api/v1/pos/auth/csrf` | Existing Spring session-backed CSRF mechanism |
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
POS_DOMAIN=restaurantpos.localhost COOKIE_SECURE=false ./scripts/dev-platform.sh
# Separate terminal:
POS_DOMAIN=restaurantpos.localhost npm run dev:pos
```

Use `http://<registered-slug>.restaurantpos.localhost:3003`. On systems without wildcard localhost resolution, add an explicit hosts entry. Backend reservation rows currently use `.restaurantpos.texzora.cloud` from existing provisioning; for local hostname testing, update only your isolated development database reservation to the matching `.restaurantpos.localhost` hostname. Never change production reservations for local testing. Alternatively use the real hostname mapped locally with local HTTP only and configure the browser origin consistently.

Owner activation is still through the existing Admin invitation link. Sign into the admin app, activate a development plan, provision a restaurant with your own owner email/username and a manual slug, securely open the returned activation link and choose a password. No production or hardcoded demo credentials are shipped.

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

Route only `*.restaurantpos.texzora.cloud` to this app, retain `restaurantpos.texzora.cloud` on the marketing app, and reject unrecognized Host values at ingress. Operator must provision wildcard DNS to approved ingress and TLS covering this exact nested wildcard: `*.texzora.cloud` does not cover it. Preserve original Host through the ingress; strip caller forwarding headers. No DNS, certificates, remote pushes or deployments were performed. Docker/compose, production ingress configuration, monitoring, restore and rollback exercises for the new app are pending.

### Remaining milestone tasks

1. **Milestone 1:** tenant-bound activation and password recovery UI; device/session listing/revocation; admin temporary-password flow; explicit lifecycle provisioning checks; transactional hostname change/history/session revocation; trusted proxy client-IP handling; safe subscription owner exception policy; logo/shared-brand integration; responsive browser verification at 360/390/768/1024/1440; session pool/revocation coverage; deployment wiring. Login uses username/email and password. MFA is not required, per the user’s scope decision on 26 October 2026; it is not a production acceptance gate. Password hashing, CSRF protection, rate limiting, session expiry and tenant authorization remain required.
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
