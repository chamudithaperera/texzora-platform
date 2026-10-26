# Restaurant POS

## Current access model — 26 October 2026

Restaurant POS uses a shared hostname and database-backed restaurant slugs:

- Product marketing: `https://restaurantpos.texzora.cloud/`
- Restaurant login and current owner workspace: `https://restaurantpos.texzora.cloud/<slug>`
- Activation: `https://restaurantpos.texzora.cloud/<slug>/activate#token=<token>`

The marketing app forwards restaurant paths to the existing POS app with the original Host. POS assets use `/_pos`; marketing public assets use `/_marketing`. Root marketing APIs remain under `/api/public`. The API and database remain private. No wildcard DNS, wildcard certificate, per-restaurant certificate, or TLS authorization endpoint is needed. The existing product certificate covers all restaurant paths. Old subdomain links are replaced, not redirected. The previously saved wildcard DNS record is unused; no DNS changes are part of this release.

## Identity and API boundaries

The browser API is `/<slug>/api/v1/pos/<endpoint>`; the allowlisted POS proxy forwards to Spring `/api/v1/pos/{slug}/<endpoint>`:

| Method | Endpoint | Behavior |
| --- | --- | --- |
| GET | `context` | Public restaurant name, slug and logo; checks lifecycle/subscription |
| GET | `auth/csrf` | Establish CSRF session for this restaurant |
| POST | `auth/activate` | `{token,password}`; atomically activate invited owner, no login |
| POST | `auth/login` | Assigned username/email and owner-created password |
| GET | `me` | Recheck immutable tenant ID, active membership, lifecycle and subscription |
| POST | `auth/logout` | Verify tenant-bound membership and invalidate this session |

The exact configured product Host is required. Caller tenant headers are rejected; forwarding headers never select a tenant. Existing unique `tenant.slug` resolves the tenant. Historical hostname reservations remain intact but are no longer created or used to grant access. Tenant IDs, owner identities/passwords, memberships, plans, subscriptions and business records are preserved. No database migration or token rewrite is required.

Each restaurant uses `TEXZORA_POS_<slug>` with Path `/<slug>`, HttpOnly, SameSite=Lax and Secure in production. Only its selected cookie is translated to the private Spring session. Admin cookies and old POS cookie names are never forwarded. Cookie paths are browser scoping, not authorization: replayed cookies still fail backend tenant checks. These routes share a browser origin, so future tenant-provided content must never be served as executable HTML/JavaScript.

Activation links are copy-only; no invitation email is sent. Tokens remain hashed, tenant-bound, single-use and valid for 24 hours. Regeneration invalidates the previous invitation. An outstanding unexpired token works in its equivalent new path URL. Active owners cannot use invitations for password resets. Passwords require matching confirmation and 12–72 UTF-8 bytes. The page reads the fragment token into memory, removes the fragment, creates no authenticated session, and redirects to `/<slug>?activated=1` with “Password created. Please sign in.” MFA is not required.

## Local development and deployment

Configure Spring and POS with `POS_DOMAIN=restaurantpos.localhost`; set `POS_PUBLIC_PROTOCOL=http`, `COOKIE_SECURE=false` for isolated local testing. Set Spring `POS_PUBLIC_PORT=3001` for links through the marketing gateway. Set marketing `POS_INTERNAL_URL=http://127.0.0.1:3003`. Open `http://restaurantpos.localhost:3001/<slug>`; no wildcard localhost setup is needed. POS can also be tested directly at port 3003 with the configured product Host.

Compose supplies `POS_INTERNAL_URL=http://pos:3003` to marketing. POS uses `API_INTERNAL_URL=http://api:8080`. Production retains `POS_DOMAIN=restaurantpos.texzora.cloud`, `POS_PUBLIC_PROTOCOL=https` and secure cookies. Caddy serves the three existing base domains; Nginx examples follow the same model. Main pushes run checks, build immutable images, back up the database and deploy only Texzora. Unrelated applications are not restarted or reconfigured.

## Verification and remaining scope

Run workspace lint, typechecks, builds and tests; PostgreSQL integration tests; deployment mock checks; and gateway HTTP tests. Exercise tenant token/session isolation, concurrent activation, replay/expiry/regeneration, Origin/CSRF, admin separation, subscription suspension and independent restaurant logout. Inspect login/activation at 360, 390, 768, 1024 and 1440 pixels with keyboard and error states.

Milestone 1 remains in progress. Completed foundations include path-based restaurant routing, tenant-bound owner activation/login, independent restaurant sessions, subscription access checks and deployment wiring. Operational POS modules are separate work.

Local verification for this routing change passed workspace lint/typechecks/builds/tests, 31 PostgreSQL/backend tests and 8 deployment boundary tests. HTTP checks through the actual marketing/POS gateway verified activation without authentication, wrong-tenant/replayed tokens, username/email login, simultaneous sessions, forged cookies, independent logout, tenant-header rejection, unknown restaurant 404s, and nine POS asset URLs. Login/activation pages were also inspected in a browser; screenshots are local verification artifacts, not committed credentials.

### Remaining milestone tasks

1. **Milestone 1:** owner password recovery UI; device/session listing/revocation; admin temporary-password flow; explicit lifecycle provisioning checks; transactional slug change/history/session revocation; trusted proxy client-IP handling; safe subscription owner exception policy; logo/shared-brand integration; broader responsive/touchscreen verification of future modules; session pool/revocation coverage; deployment wiring. Login uses username/email and password. MFA is not required, per the user’s scope decision on 26 October 2026; it is not a production acceptance gate. Password hashing, CSRF protection, rate limiting, session expiry and tenant authorization remain required.
2. **Milestone 2:** saved setup wizard, editable restaurant settings, branches within plan limits, employee identities/invitations, custom RBAC, branch assignments, permission-aware navigation. Current foundation only supports existing OWNER memberships.
3. **Milestone 3:** categories/items/variants, modifier groups, exact-decimal ingredients/conversions, versioned recipes and prices, archive behavior, historical snapshots.
4. **Milestone 4:** durable idempotent orders, explicit preparation/payment transitions, tables/floors, kitchen incremental tickets, tenant-authenticated SSE/WebSockets, transactional outbox.
5. **Milestone 5:** exact-decimal tender/allocation/refund ledgers, permissioned voids/discounts, cash shifts/reconciliation, durable receipt jobs/attempts/acknowledgment/reprints. Hardware printing requires an authenticated local bridge/agent and real-device acceptance testing; no printer transport exists yet.
6. **Milestone 6:** append-only stock ledger, recipe/modifier consumption once per configured stage, concurrency control, receiving/purchasing/waste/transfers/reversals.
7. **Milestone 7:** real dashboard/report aggregates and reconciliation, customers/privacy, multi-branch operation, authorized exports, actual admin usage counters. Login audit exists; aggregated POS usage does not.
8. **Milestone 8:** independently entitled signed QR tables/orders, flood controls, loyalty, delivery adapters. No third-party payment/delivery provider is connected.
9. **Milestone 9:** mandatory two-tenant 30-step E2E acceptance scenario; full security matrix; pool reuse/RLS tests; mobile/touch/keyboard and reconnect QA; performance tests; backup/restore/rollback; deployment and hardware validation.

