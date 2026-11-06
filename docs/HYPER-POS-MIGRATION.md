# Hyper POS parity migration

## Objective

Reproduce the purchased Hyper POS user experience and supported workflows in
Texzora Restaurant POS without replacing Texzora's client-slug routing,
subscription lifecycle, owner identity, branch ownership, PostgreSQL RLS or
restricted runtime database role.

The Hyper source is a Laravel single-installation application. Its Blade,
CSS, JavaScript, routes, models and migrations are implementation references;
Texzora remains a Next.js client with a Spring Boot API and tenant-scoped
PostgreSQL schema.

## Non-negotiable boundaries

- Client access remains `https://restaurantpos.texzora.cloud/<slug>` and
  `/<slug>/pos`.
- Tenant selection comes only from the normalized path slug on the configured
  POS host. Caller-supplied tenant or forwarding headers never select scope.
- Every mutable business table includes `tenant_id`; branch records also carry
  `branch_id` where appropriate. RLS is enabled and forced.
- Posted sales, payments, stock ledger entries and accounting entries are
  append-only. Corrections use explicit reversal records.
- Browser totals are previews. The API validates prices, taxes, discounts,
  stock effects and payment totals.
- Hyper licensing, activation and update-check code is not part of Texzora.

## Parity map

| Hyper area | Texzora target | Status |
| --- | --- | --- |
| Dashboard | Live branch dashboard and alerts | Existing sales aggregates; visual migration started |
| POS / cashier | Restaurant sell screen, modifiers and receipts | Cash sale foundation complete |
| Terminals / hardware | Terminal binding, customer display and print bridge | Planned |
| Sales history / returns | Search, receipt, void/refund and return reasons | Sale history foundation; returns planned |
| Kiosk orders | Restaurant kiosk and QR order queue | Planned |
| Customers / groups / payments | Customer CRM, credit and statements | Typed customer/group CRUD complete; credit and statements planned |
| Shifts / cash drawer | Open, X report, close and variances | Planned |
| Products / categories / units | Menu, variants, modifier groups and measurement units | Menu/categories/sizes/extras foundation complete |
| Inventory | Ingredients, recipes, movements, counts, waste and transfers | Browser workspace persisted; stock ledger planned |
| Purchases / suppliers / expenses | PO, receiving, returns, supplier payments and expenses | Browser workspace persisted; typed ledgers planned |
| Reports | Sales, stock, customer, supplier and staff reports | Dashboard aggregates complete; report registry planned |
| Accounting | Journal, chart, periods, mappings and statements | Planned after operational ledgers |
| Tax management | Components, groups and classifications | Basic tax rate exists; full model planned |
| Users / roles | Employees, roles, permissions and branch assignments | Owner auth exists; RBAC planned |
| Stores | Texzora branches | Existing platform entity |
| Settings | Restaurant, receipt, currency, numbering, payment and regional settings | Charge settings foundation complete |
| Offline / sync | Indexed catalog, queued orders and conflict log | Draft retention exists; durable sync planned |

## Delivery order

1. Hyper design system and navigation shell.
2. Durable restaurant workspaces and typed table/kitchen order model.
3. Staff/RBAC, shifts, terminals and printing.
4. Ingredient recipes and append-only stock ledger.
5. Suppliers, purchase receiving, returns and expenses.
6. Refund/allocation ledgers and customer credit.
7. Report registry, exports and accounting.
8. Kiosk/QR ordering, offline sync and hardware acceptance.

## Current migration slice

Flyway V10 introduces `pos_workspace_state`, an RLS-protected,
branch-scoped compatibility store for tables, kitchen tickets, ingredients,
purchases, customers and staff. It removes the single-browser limitation while
dedicated restaurant ledgers are built. Completed sales and payments continue
to use the immutable V5 tables and never enter this compatibility store.

Flyway V11 replaces the customer compatibility state with typed
`pos_customer_group` and `pos_customer` tables. Customer email uniqueness,
group membership, contact details, loyalty counters, optimistic versions and
tenant isolation are enforced by the API/database. Customer credit,
statements and automatic sale attribution remain later ledger work.
