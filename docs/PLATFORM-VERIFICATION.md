# Verification — 26 October 2026

## Automated checks

| Check | Result |
| --- | --- |
| `npm run lint` | PASS, all three apps; no errors or warnings |
| `npm run typecheck` | PASS, all three apps |
| `npm test` | PASS, six existing website contact/configuration tests |
| `npm run build` | PASS, all three Next.js production builds |
| `mvn -f services/platform/pom.xml verify` | PASS, executable JAR packaged; 19 integration tests, zero failures/errors/skips |
| Flyway + Hibernate schema validation | PASS on actual PostgreSQL 14.20, both migrations |
| `git diff --check` | PASS |

Java 17.0.12, Maven 3.9.14, Spring Boot 3.5.16, Next.js 16.4.3. PostgreSQL ran in a temporary, loopback-only cluster on port 55432 because the installed Docker daemon was not running. No H2/in-memory substitute was used. CI is configured with PostgreSQL 16; that hosted CI run has not been executed here.

The 19 integration cases verify:

1. Protected admin routes and mutation CSRF enforcement.
2. Private draft/publication gating, including partial publication settings.
3. Persistent demo requests, admin lead visibility and audit event creation.
4. Server validation and honeypot/spam rejection without saved leads.
5. Complete transactional provisioning, retry key behavior, duplicate slugs, token hashing, owner activation and single-use enforcement.
6. Invalid subscription dates leave no partial tenant/owner.
7. A database owner-uniqueness conflict rolls back the entire tenant transaction.
8. Support read-only permissions and revocation of disabled-admin access.
9. Actual password login, mandatory MFA, session persistence/logout and TOTP reuse protection.
10. Subscription renewal/assignment, price snapshot, MRR and audit events.
11. Slug normalization, reserved names and invalid slug forms.
12. Durable rate buckets retain rejected attempts.
13. Lead conversion persists the tenant link and supports identical retries.
14. Expired/reused reset tokens are rejected; reset retains MFA and hashes the password.
15. Simultaneous creation requests for one slug result in one success and one conflict.
16. Forwarded IP spoofing is ignored without a configured trusted ingress.
17. Recovery sends a one-time fragment link through a test mail transport and stores only a hash; unknown accounts receive the same public response.
18. SMTP transport failure invalidates the generated recovery token.
19. Database-backed client search, status filtering, sort order and page boundaries.

Expected uniqueness-violation messages appear in the backend test log during the deliberate rollback/concurrency cases. The final Surefire summary is 19 tests passed. Test values are synthetic and isolated from production.

## Browser review

The local production builds were also exercised in the browser against a separate `texzora_preview` PostgreSQL database:

- Password authentication reaches a required authenticator challenge; correct TOTP opens the actual dashboard.
- The initial dashboard shows zero restaurants and no fabricated revenue/usage records.
- A public demo request displays success after saving and then appears in Admin → Leads.
- A private Starter plan was activated **only in the disposable preview database**; publication remained disabled. The public plans API still returned `[]` afterwards.
- The complete six-step wizard was exercised: profile → owner → live slug check → subscription → activation policy → review/create. The resulting client detail screen shows `PREPARED_FOR_PHASE_3`, rather than a live POS workspace.
- A direct database check confirmed one tenant, owner, membership, primary branch, subscription, hostname reservation and lead from those browser actions.
- Marketing mobile menu opening, feature navigation and menu closing were checked.
- FAQ expansion was checked.
- Admin mobile sidebar opening, system navigation and closing were checked.
- Real plan editing and save confirmation were checked.

Restaurant, administrator login and authenticated dashboard were captured at **360, 390, 768, 1024 and 1440 CSS pixels**, then reviewed individually and in a contact sheet. Document width stayed within the viewport at each measured size. Captures account for the browser scrollbar/content scale. Sidebar animation was allowed to finish before final mobile captures. Additional mobile feature, FAQ, systems and created-client views were reviewed. Typography, original-logo cropping, understated card borders, responsive spacing, overflow, and muted text contrast were refined during review.

The reference comparison used the actual website's saved product-gallery screenshot and source because the uploaded attachment contained no separate image. No claim is made of a pixel-perfect comparison to an absent attachment.

Some development-browser logs identified third-party extension attributes (`bis_skin_checked`, Grammarly attributes) injected into SSR markup. These are browser-environment hydration warnings; they were not hidden by blanket hydration suppression. Final layout screenshots use the production frontend builds.

## Local screenshot inventory

These local artifacts are intentionally ignored by Git, following the repository's existing `artifacts/` convention:

```text
artifacts/restaurant-admin/
  restaurant-{360,390,768,1024,1440}.png
  admin-login-{360,390,768,1024,1440}.png
  admin-dashboard-{360,390,768,1024,1440}.png
  restaurant-features-390.png
  restaurant-faq-390.png
  admin-systems-390.png
  demo-saved.png
  lead-persisted.png
  client-created-390.png
  client-created-1440.png
  responsive-review.jpg
```

Dashboard breakpoint captures were taken before the browser onboarding test; the later client screenshot shows the newly persisted test restaurant. No activation/reset token is included in the delivered screenshots.

## Unverified deployment dependencies

- Container files and compose configuration are supplied but were not built/run because the Docker daemon was unavailable.
- Real SMTP delivery requires the user's configured mail transport; success/failure logic was integration-tested with a controlled mail transport.
- Production HTTPS, trusted proxy ranges, certificates, backups and DNS remain environment setup tasks. No production account, deployment, DNS or TLS change was made.
- The Phase 3 POS application, sales/orders and tenant runtime are intentionally absent. See `PLATFORM.md` for the precise integration boundary and remaining operational work.
