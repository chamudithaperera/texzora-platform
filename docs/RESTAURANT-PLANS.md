# Restaurant plans and subscription dates

The sidebar **Plans → Restaurant POS** page uses the same persisted plan management as Systems → Restaurant POS → Plans. HR Management and Retail POS subtabs are visibly disabled.

Flyway `V4__restaurant_plan_catalog.sql` adds seven active, private plans:

| Term | Plans | Duration |
| --- | --- | --- |
| Free trial | Free Trial | Exactly 7 days |
| Monthly | Basic, Standard, Pro | Trial days, then one calendar month |
| Yearly | Basic, Standard, Pro | Trial days, then one calendar year |

Free Trial has zero contracted price. Paid prices are unspecified until an administrator configures them; no amounts or public pricing are invented. Initial branch/user/terminal limits use the existing minimum configuration (1/3/1) and can be edited per plan. Every pre-existing plan and subscription remains intact. Old plans are labelled Custom and retain their existing manual billing/date behavior.

## Creation and renewal

For new catalog plans, choose the plan, start date and optional trial days (0–90). Free Trial fixes this field to 7. The form shows a read-only **Valid through** date and **Renewal date** (or **Expires on** for the free trial). Monthly/yearly terms are determined by the plan; there is no separate cycle choice.

As requested, paid trial days extend the first term: add trial days to the start date, then add one calendar month/year. Calendar month ends and leap years clamp consistently in Java and TypeScript. For example:

- Free Trial starting 2026-10-26: valid through 2026-11-01, expires 2026-11-02.
- Monthly starting 2026-10-26 with 7 trial days: paid term starts 2026-11-02, valid through 2026-12-01, renewal 2026-12-02.
- Monthly starting 2026-01-31 without trial: valid through 2026-02-27, renewal 2026-02-28.

The database retains its existing **inclusive** `end_date` convention. Expiry/renewal occurs the following day at midnight UTC, matching existing POS authorization. The backend calculates dates and contracted price; caller-supplied cycle/end dates cannot extend a catalog term. Subscription create/update DTOs permit omitted cycle/end date for catalog plans. Custom plans still require valid explicit dates and a cycle. Plan APIs expose nullable `billingPeriod` (`TRIAL`, `MONTHLY`, `ANNUAL`); null denotes an existing/custom plan. Catalog billing periods cannot be changed in place.

Use **Subscriptions → Manage / renew** to choose the next plan and start date; the same calculated form is used. Renewals are manual administrative changes, not automatic payment collection. Expired and suspended subscriptions remain denied by the existing server-side date/status checks. A background task updates stored expired statuses and transitions completed paid trial phases to ACTIVE every minute, preserving suspended/cancelled statuses and incrementing optimistic versions. Saving a historical term immediately records its effective status.

## Verification and rollout

The migration is applied automatically by Flyway on the next backend start. No production database, DNS or deployment was changed. Back up and follow the existing migration/deployment procedure before rollout.

Checks cover exact seven-day trials, trial extensions, month ends/leap years, forged dates, renewal into a paid term, lifecycle expiry, preservation of suspensions, and the actual catalog SQL retaining existing plans. Frontend previews have matching calendar tests. See the final task result for executed check counts.

Verified on 26 October 2026: 28 PostgreSQL integration tests plus 2 backend calendar tests passed; 12 frontend tests passed across the workspace. Workspace lint, typechecks and production builds passed, including a final admin build. An isolated preview database applied V4 and the browser displayed the seven active catalog plans, the Plans sidebar/product subtabs, the fixed seven-day free-trial dates, and monthly/yearly renewal dates extended by seven trial days. Screenshots are in ignored `artifacts/plans/`. No production database was accessed.
