# TexZora Platform

The TexZora Cloud corporate website, built with Next.js App Router, TypeScript, Tailwind CSS 4, Geist and Lucide. This repository is an npm workspace; implemented applications include `apps/website`, `apps/restaurant-website`, `apps/admin`, and the Spring Boot API in `services/platform`. The tenant POS foundation lives in `apps/restaurant-pos`; operational POS modules remain pending. See [docs/RESTAURANT-POS.md](docs/RESTAURANT-POS.md) for verified scope and the milestone tracker.

## Local development

Requires Node.js 22+ and npm. From the repository root:

```sh
npm ci
cp apps/website/.env.example apps/website/.env.local
npm run dev
```

Open http://localhost:3000. The email integration is optional for local preview; the form clearly states that requests cannot be sent until configured.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

Use one Next.js process per build directory; stop development before production builds. `next typegen` creates route types for standalone typechecking. Build and start from the root or run the matching npm scripts in `apps/website`.

## Structure

- `apps/website/src/app/`: static homepage, global design tokens and responsive styles, SEO routes, original Open Graph image, draft legal pages and server-only contact endpoint.
- `apps/website/src/components/`: reusable navigation, branding, original product interfaces, contact form, FAQ, footer and progressive scroll reveals.
- `apps/website/src/lib/`: site configuration, shared Zod validation, server email service, rate limiting and contact tests.
- `package-lock.json`: committed dependency versions for reproducible installs.

## Content and design

Original white, ice-blue and deep-navy art direction. The hero follows Surge Cloud’s dark editorial layout with an original continuous particle field: loose blue pixels enter from the left, converge through the TexZora gateway, and move along ordered rows through five dotted pixel icons: POS & Billing, Retail & Shops, Staff Management, Inventory & Purchasing, and Reports & Analytics. Icon pixels shimmer, drift and regroup. Behind them, one continuous grid of evenly spaced square particles travels left to right at a shared speed, with a bright-white highlight that advances every 2.2 seconds. Hover or keyboard focus highlights the selected item; the icon returns to the automatic sequence afterward. Stream particles use the same blue/white palette and varied square sizes as the floating arrivals. Alternating monospace labels sit above and below the open strip; pointer hover or keyboard focus selects its description, and clicking jumps to the corresponding feature. No competitor source code, text, logos or imagery is used. Product graphics and food illustrations are React/SVG/CSS. UI previews contain illustrative restaurant/account data and are labelled concepts. Restaurant POS is in development; other products are explicitly planned. No customer claims, pricing, release dates or operational guarantees are invented.

TexZora Cloud is the platform creating a family of POS, HR and other business software systems. Our Solutions showcases products, not Restaurant POS features: Restaurant POS is the first linked card and remains in development; HR Management, Retail POS, Hotel Management, Gym Management and Inventory Management are clearly labelled placeholder systems with illustrative skeleton interfaces and no product links. The gallery retains cropped animated previews and adapts from three columns to two and one. Motion pauses off-screen, in hidden tabs, through the pause control, or for reduced-motion preferences. Menu category filters and sample cart add/remove/complete controls are interactive local demonstrations. The hero particle stream moves at twice its original speed. Desktop pointer movement draws nearby pixels into a loose spring ring within 190px, with a blue glow and an eased return to the flow; touch input is excluded. It runs at a capped 30 frames per second, stops its animation loop off-screen/in hidden tabs, and renders a still composition for reduced-motion preferences. The hero product label cycles every 4.8 seconds through Restaurant POS, HR Management, Retail POS, Hotel Management, Gym Management and Inventory Management. Restaurant POS is marked in development; the other names are placeholder concepts. A pause/resume button controls the particles, text rotation and module animations. On phones the five capabilities reflow into two centered rows; tablets show a single fitted row. The particle stream follows the icon rows, without a horizontally cropped desktop canvas. The sample checkout processes no payment. Mobile navigation supports Escape, focus wrapping, closing on selection and desktop resize. FAQ uses native exclusive `details`. Content remains visible without scroll observers; reduced-motion preferences disable motion.

The supplied transparent TexZora wordmark is stored unchanged at `public/brand/texzora-cloud-wordmark.png` and displayed by `components/brand.tsx` across the website and product previews. Its canvas padding is hidden in CSS. The Open Graph image uses the same asset; the small favicon retains the abstract cloud mark. Set `NEXT_PUBLIC_RESTAURANT_URL` at build time to change external product links. These links point to a future separate product site; this repository does not implement or guarantee that destination's availability.

## Contact integration

Set in `apps/website/.env.local` locally, or your hosting environment:

| Variable                                              | Purpose                                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `RESEND_API_KEY`                                      | Server-only Resend sending key.                                                                   |
| `CONTACT_FROM_EMAIL`                                  | Sender on your verified Resend domain, e.g. `TexZora <website@your-verified-domain>`.             |
| `CONTACT_TO_EMAIL`                                    | Company inbox receiving enquiries.                                                                |
| `CONTACT_ALLOWED_ORIGIN`                              | Public origin, e.g. `https://texzora.cloud`, without a trailing slash. Leave unset for localhost. |
| `TRUST_PROXY`                                         | `true` only behind infrastructure that overwrites forwarding headers.                             |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Optional shared rate limiter for serverless/multiple instances.                                   |

The homepage checks contact configuration at request time, so delivery secrets can be supplied when the Docker container starts. Recreate the website container after changing runtime variables. Secrets remain server-only. `NEXT_PUBLIC_RESTAURANT_URL` is the only public environment value.

The endpoint validates the same Zod schema as the client, rejects honeypots, bounds body size to 16 KB including streamed bodies, checks browser origins and limits submissions to five per 15 minutes. Without Redis, limits are per process and reset on restart; with `TRUST_PROXY=false`, requests share a conservative common bucket. For public production, configure shared Redis and a trusted proxy. Redis errors fail closed. Hashed IP counters expire after 15 minutes. Logs do not include enquiry details or credentials.

Success requires a successful Resend response containing a message ID. This confirms provider acceptance, not final inbox delivery. Configure delivery monitoring in Resend for bounces/failures. No database/CRM storage is implemented. Network failure is reported without claiming delivery. Test configured delivery with your own inbox before launch. The test suite mocks the provider and never sends real emails.

The privacy and terms pages are explicitly **drafts**, excluded from indexing. Finalize legal entity details, privacy contact, retention policy, processor terms and applicable law before enabling public collection. No analytics are installed.

## Deploy and connect texzora.cloud (manual)

No deployment, DNS changes or production pushes are performed by this project setup.

### Vercel

1. Import this repository and select Next.js. Set **Root Directory** to `apps/website` and enable inclusion of source files outside that root if prompted for the monorepo lockfile.
2. Use `npm ci` for installation from the workspace root (or retain Vercel's npm workspace detection), `npm run build` inside the selected root, and the default Next.js output settings. Node.js 22 or newer is required.
3. Add the environment variables above, including the verified sender and company inbox. For production, set `CONTACT_ALLOWED_ORIGIN=https://texzora.cloud`, trusted proxy handling and shared Redis. Preview deployments should omit the canonical contact origin or use their own origin.
4. Deploy a preview, review content, complete the legal drafts and test actual email receipt. Deploy production manually when approved.
5. In the hosting project's **Domains**, add `texzora.cloud` (optionally `www.texzora.cloud`). At your DNS provider, enter the exact A/CNAME/verification values returned by the hosting dashboard. Do not assume or reuse historical IP addresses. Wait for verification and HTTPS issuance; choose the apex as canonical and redirect www if added.
6. Verify `/`, `/sitemap.xml`, `/robots.txt`, `/opengraph-image`, anchor navigation and contact receipt on the real domain. Keep admin and restaurant subdomains in their own future projects.

### Node hosting

Run `npm ci && npm run build` at the repository root, then `npm start` with the environment configured and a TLS reverse proxy forwarding to the selected `PORT` (default 3000). Configure trusted forwarding headers at the proxy. Point the domain using that host's supplied DNS records. The server contact endpoint requires a Node runtime; static-only hosting/export will not provide email submission.

## Verification

See [VERIFICATION.md](VERIFICATION.md) for the recorded checks and browser findings. No production contact credentials were supplied, so real email receipt is a required operator check before launch.


## Restaurant POS and platform administration

The new restaurant marketing website, administrator application and Spring/PostgreSQL service are documented in [docs/PLATFORM.md](docs/PLATFORM.md). See [docs/PLATFORM-VERIFICATION.md](docs/PLATFORM-VERIFICATION.md) for checks and responsive browser captures. The original website remains the default `npm run dev` target.

## AWS Lightsail alongside MThreads

See [deployment/LIGHTSAIL.md](deployment/LIGHTSAIL.md) for the isolated `texzora-prod` stack, GitHub Actions deployment, backups, domain routing, and operator setup. The production workflow is manual until the initial server and DNS checks are complete.
