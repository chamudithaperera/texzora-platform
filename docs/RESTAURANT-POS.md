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

The exact configured product Host is required. Caller tenant headers are rejected; forwarding headers never select a tenant. Existing unique `tenant.slug` resolves the tenant. Historical hostname reservations remain intact but are no longer created or used to grant access. Tenant IDs, owner identities/passwords, memberships, plans, subscriptions and business records are preserved. The routing change preserves all existing records/tokens; the sales tables are added separately in V5.

Each restaurant uses `TEXZORA_POS_<slug>` with Path `/<slug>`, HttpOnly, SameSite=Lax and Secure in production. Only its selected cookie is translated to the private Spring session. Admin cookies and old POS cookie names are never forwarded. Cookie paths are browser scoping, not authorization: replayed cookies still fail backend tenant checks. These routes share a browser origin, so future tenant-provided content must never be served as executable HTML/JavaScript.

Activation links are copy-only; no invitation email is sent. Tokens remain hashed, tenant-bound, single-use and valid for 24 hours. Regeneration invalidates the previous invitation. An outstanding unexpired token works in its equivalent new path URL. Active owners cannot use invitations for password resets. Passwords require matching confirmation and 12–72 UTF-8 bytes. The page reads the fragment token into memory, removes the fragment, creates no authenticated session, and redirects to `/<slug>?activated=1` with “Password created. Please sign in.” MFA is not required.

## Local development and deployment

Configure Spring and POS with `POS_DOMAIN=restaurantpos.localhost`; set `POS_PUBLIC_PROTOCOL=http`, `COOKIE_SECURE=false` for isolated local testing. Set Spring `POS_PUBLIC_PORT=3001` for links through the marketing gateway. Set marketing `POS_INTERNAL_URL=http://127.0.0.1:3003`. Open `http://restaurantpos.localhost:3001/<slug>`; no wildcard localhost setup is needed. POS can also be tested directly at port 3003 with the configured product Host.

Compose supplies `POS_INTERNAL_URL=http://pos:3003` to marketing. POS uses `API_INTERNAL_URL=http://api:8080`. Production retains `POS_DOMAIN=restaurantpos.texzora.cloud`, `POS_PUBLIC_PROTOCOL=https` and secure cookies. Caddy serves the three existing base domains; Nginx examples follow the same model. Main pushes run checks, build immutable images, back up the database and deploy only Texzora. Unrelated applications are not restarted or reconfigured.

## Counter / takeaway sales POS

Successful login and an existing authenticated session open `/<slug>/pos` directly. Activation still creates no authenticated session and returns to `/<slug>`; its success notice is displayed only before login. Owners see Sell, Menu, Sales History and Settings. New restaurants have an empty menu, not demo products or transactions.

Owners manage versioned categories/items, availability and archival. The menu is shared by existing restaurant branches. Currency is LKR. Prices exclude tax and service charge, both initially zero and configurable from 0–100%. Both are calculated separately on the item subtotal using decimal half-up rounding to two places. Quantities are whole numbers from 1–999; a sale has at most 100 distinct items and a positive total. Cash must cover the total; the server calculates change.

The browser stores branch-specific draft carts and any unresolved checkout request/key in session storage. Switching branch requires confirmation to clear the current cart. Refresh retains the cart and selected branch. Offline carts remain visible in an already-open POS, but server access and posting require a connection. Signing out clears this restaurant’s drafts. A pending payment blocks cart/branch changes and sign-out until the same key is safely resolved; expired sessions can sign in again and recover it.

### Sales API

All routes below extend `/api/v1/pos/{slug}` and are exposed only through the tenant POS allowlist. Protected operations revalidate owner membership, subscription and branch ownership; mutations require CSRF and same-origin requests.

| Method | Route | Behavior |
| --- | --- | --- |
| GET | `menu` | Categories and items, including archived records for management |
| POST / PUT | `menu/categories` / `menu/categories/{id}` | Create or version-checked update/archive |
| POST / PUT | `menu/items` / `menu/items/{id}` | Create or version-checked update/archive |
| GET / PUT | `settings` | Read/update charge rates with a version |
| POST | `branches/{branchId}/quotes` | `{lines:[{itemId,quantity,version}],settingsVersion}`; authoritative totals |
| POST | `branches/{branchId}/sales` | `{quote,expectedTotal,tendered}` plus UUID `Idempotency-Key` |
| GET | `branches/{branchId}/sales?page=0` | Twenty completed sales per page |
| GET | `branches/{branchId}/sales/by-key/{key}` | Recover a completed attempt without charging again |
| GET | `branches/{branchId}/sales/{saleId}` | Immutable receipt snapshot |
| GET / POST | `branches/{branchId}/ingredients` | List typed branch stock or create an ingredient with an opening balance |
| PUT | `branches/{branchId}/ingredients/{ingredientId}` | Version-checked ingredient metadata update |
| POST | `branches/{branchId}/ingredients/{ingredientId}/adjust` | Append receipt, correction or waste movement and atomically update stock |
| GET | `branches/{branchId}/stock-movements` | Recent immutable branch stock movement history |
| GET | `branches/{branchId}/floor-plan` | Versioned branch floors and dining tables |
| POST / PUT | `branches/{branchId}/floors` / `floors/{floorId}` | Create or version-check a floor update |
| POST / PUT | `branches/{branchId}/tables` / `tables/{tableId}` | Create or version-check capacity/status updates |
| GET | `branches/{branchId}/kitchen-tickets` | Active New, Preparing and Ready kitchen tickets |
| PUT | `branches/{branchId}/kitchen-tickets/{ticketId}` | Versioned forward-only kitchen stage transition |

Money responses use decimal strings. Stale prices, settings, unavailable items and mismatched retry contents return 409 without a new payment. Validation/insufficient cash returns 400, missing/out-of-scope resources 404, invalid sessions 401 and denied/suspended access 403. Identical successful retries return the original receipt even if the menu has since changed. After an uncertain network error, retry the same saved request/key; never create a fresh key to guess whether cash was recorded.

Flyway V5 adds tenant-scoped settings, categories, items, receipt counters, sales, lines and cash payments. A transaction locks branch receipt numbering and menu/settings versions, creates the complete sale/payment/snapshot, advances numbering and audits the sale atomically. Sales, lines and payments have no runtime UPDATE/DELETE privileges. Receipts retain restaurant/branch/cashier/price/rate snapshots; later edits do not change past receipts. Browser Print / Save PDF is included; automatic hardware printing is not.

### Restricted database runtime

Production runs `texzora_runtime`, a non-owner role with neither superuser nor RLS-bypass privileges. New POS tables enforce and force RLS using transaction-local `texzora.tenant_id`; every service transaction establishes it from the authenticated tenant. Pool reuse must clear the context. Legacy platform/auth/session tables retain the grants needed for existing behavior.

`deployment/provision-runtime.py` privately generates/preserves `DATABASE_RUNTIME_PASSWORD`, provisions this login and atomically updates the private `.env`. The deployment then runs the API image once with `--migrate-only` as a separate migration service, using the existing database owner. The running API has Flyway disabled and receives only runtime credentials; migration-owner credentials are not in its container. A startup guard rejects owner/bypass credentials, table ownership, missing enforced RLS or mutable ledger privileges. V6 adds database checks for matching sale/line totals and positive receipt numbering. Role or migration failure stops deployment before replacing the application. Database backup precedes both steps. Initial local Compose setup uses the same sequence: start `db`, run `python3 deployment/provision-runtime.py .env compose.yml texzora-local`, run the `migration` profile’s `migrate` service, then start the `apps` profile, always with `-p texzora-local`. For a database restore, provision the runtime role before restoring grants, then run migrations before starting the API.

## Verification and remaining scope

Run workspace lint, typechecks, builds/tests, PostgreSQL integration tests, deployment boundary checks and browser QA. The backend suite covers exact charges/change, stale data, validation, archived categories, duplicate/concurrent checkout, immutable receipts, tenant/branch isolation, subscription blocks and restricted-role RLS/context cleanup. Deployment checks cover role and migration failures before application replacement. Test sales must remain in disposable local databases, not real production restaurants.

Completed foundations now include direct POS navigation, owner menu management, counter cash sales, immutable browser-printable receipts, history, tenant RLS on POS tables and separate migration/runtime credentials. The remaining milestones are broader than this first working cash POS.

### Remaining milestone tasks

1. **Milestone 1:** owner password recovery UI; device/session listing/revocation; admin temporary-password flow; explicit lifecycle provisioning checks; transactional slug change/history/session revocation; trusted proxy client-IP handling; safe subscription owner exception policy; logo/shared-brand integration; broader responsive/touchscreen verification of future modules; session pool/revocation coverage; deployment wiring. Login uses username/email and password. MFA is not required, per the user’s scope decision on 26 October 2026; it is not a production acceptance gate. Password hashing, CSRF protection, rate limiting, session expiry and tenant authorization remain required.
2. **Milestone 2:** saved setup wizard, editable restaurant settings, branches within plan limits, employee identities/invitations, custom RBAC, branch assignments, permission-aware navigation. Current foundation only supports existing OWNER memberships.
3. **Milestone 3:** exact-decimal base-unit recipes now persist with menu items and participate in versioned checkout. Variants, modifier recipes, unit conversions, richer archive behavior and historical recipe snapshots remain.
4. **Milestone 4:** branch floors/tables and transactionally generated kitchen tickets now persist under RLS with versioned forward-only preparation stages. Held/unpaid orders, reservations, incremental pre-payment ticket changes, tenant-authenticated SSE/WebSockets and a transactional outbox remain.
5. **Milestone 5:** partial/split tender and allocation/refund ledgers, permissioned voids/discounts, cash shifts/reconciliation, durable receipt jobs/attempts/acknowledgment/reprints. Hardware printing requires an authenticated local bridge/agent and real-device acceptance testing; no printer transport exists yet.
6. **Milestone 6:** typed ingredients, base-unit menu recipes, branch balances and an append-only stock ledger now cover opening balances, manual receipts, count corrections, waste, purchase receipts and exactly-once sale consumption with concurrency-safe non-negative updates. Modifier consumption, unit conversions, transfers/reversals and partial purchase receipts/returns remain. Typed suppliers, multi-line purchase orders, server totals and stock-posting full-order receiving now exist.
7. **Milestone 7:** real dashboard/report aggregates and reconciliation, customer credit/statements/privacy, multi-branch operation, authorized exports, actual admin usage counters. Typed customer groups and customer profiles now exist; sale attribution, credit allocations and statements remain. Login audit exists; aggregated POS usage does not.
8. **Milestone 8:** independently entitled signed QR tables/orders, flood controls, loyalty, delivery adapters. No third-party payment/delivery provider is connected.
9. **Milestone 9:** mandatory two-tenant 30-step E2E acceptance scenario; full security matrix; pool reuse/RLS tests; mobile/touch/keyboard and reconnect QA; performance tests; backup/restore/rollback; deployment and hardware validation.


### Counter sales release verification — 26 October 2026

Workspace lint, typechecks, builds and tests passed locally, along with 44 backend/PostgreSQL integration tests, 2 backend unit tests and 10 deployment boundary tests. A fresh database migrated through Flyway V15. An actual restricted-login preview exercised menu/charge creation, direct login and existing-session navigation, cash receipt creation, branch confirmation/cancellation, draft reload and receipt history. An intentionally dropped post-commit response was recovered after browser reload using the saved idempotency key; the branch retained exactly one sale, one cash payment and one kitchen ticket. Sales/checkout geometry passed at 360, 390, 768, 1024 and 1440 pixels, with keyboard focus reaching cash confirmation. No production sales or demo menu records are part of these tests.
