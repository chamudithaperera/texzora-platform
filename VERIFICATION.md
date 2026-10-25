# TexZora website verification

Verified on 25 October 2026, using Node.js 25.2.1 and npm 11.12.1 locally.

## Automated checks

- `npm run lint`: passed, no errors or warnings.
- `npm run typecheck`: passed.
- `npm test`: 6 tests passed. Covers validation, email trimming, optional phone, unconfigured delivery, honeypots, confirmed provider acceptance, missing IDs, malformed provider responses and network/provider failures. External email calls are mocked.
- `npm run build`: passed. Homepage, draft legal pages, original OG image, icon, sitemap and robots are prerendered; only `/api/contact` is dynamic.
- Dependency installation audit: 0 vulnerabilities reported at installation.

## HTTP checks

The running Next.js server returned the expected responses:

| Case | Status |
| --- | --- |
| Disallowed browser origin | 403 |
| Non-JSON content type | 415 |
| Body over 16 KB | 413 |
| Malformed JSON | 400 |
| Invalid email | 400 |
| Filled honeypot | 400 |
| Valid request without email configuration | 503, no success claim |
| Rate limit exceeded | 429 |
| Homepage, privacy, terms, sitemap, robots, OG image and icon | 200 |

Canonical metadata and the visible unconfigured contact state were checked in rendered HTML.

## Browser verification

The Surge reference was viewed on desktop and at 390px to understand its broad hierarchy and mobile direction. TexZora uses original branding, copy and interface illustrations.

TexZora was checked in the in-app browser at **360, 390, 768, 1024 and 1440px**. All five reported document scroll width equal to client width, with no horizontal page overflow. Desktop, small mobile, tablet timeline, restaurant storytelling, navy foundations, layered device showcase and contact/footer views were visually inspected. Supporting text size/contrast and a mobile revenue-value wrap were corrected after inspection.

Verified interactions:

- Mobile menu opens, closes with Escape, closes on link selection, and wraps keyboard focus from the toggle to the final menu link.
- Section navigation reaches the intended anchors with an offset for the fixed header; no broken internal anchor destinations or empty link targets were found.
- Menu category filtering shows the correct sample items. Adding/removing a sample drink updates the order; completing a demo order clears it and confirms no payment was taken.
- The latest hero uses a continuous Canvas particle stream: scattered arrivals from the left converge at TexZora, then advance along ordered rows through five interactive dotted pixel icons. The industry label changed from Restaurants to Gyms in the browser, stayed unchanged while paused, and resumed successfully. Different captured frames confirmed animation; the mobile diagram now reflows into two rows without horizontal scrolling. The former dashboard hero and its Week/Month controls were replaced. The new hero was visually checked at desktop and mobile sizes; all five requested widths passed the overflow check, mobile navigation passed, and the browser error log was empty. Production build and lint passed after the redesign.
- The pixel-strip refresh uses original square-dot icon drawings, stepped shimmer/regroup motion, one continuous moving background grid, alternating labels and a sequential active state. Keyboard focus highlights the selected icon; the Reports & Insights link reached its feature anchor, and every module target exists. Pause held the active item and paused the icon-pixel CSS animations; resume restored motion. All five items fit at 360, 390, 768, 1024 and 1440px without page overflow. Production build and lint passed.
- The five-item strip contains exactly POS & Billing, Retail & Shops, Staff Management, Inventory & Purchasing, and Reports & Analytics. Browser observations showed the automatic active item advance, confirmed the active glyph computes to white, and verified keyboard selection of Retail & Shops. All five anchor targets exist. Pause/resume and overflow checks passed at 360, 390, 768, 1024 and 1440px. The strip is labelled as planned capabilities; the former detail caption has been removed.
- The cursor interaction adapts the supplied hero-tunnel.html spring-to-ring math to both the loose and ordered pixel fields, with a blue glow and twice the prior flow speed. Browser interaction near the gateway visibly attracted particles while five item links and the full-width canvas remained in place; lint and production build passed.
- Responsive pixel layout: all five item bounds fit within the page at 360, 390, 600, 601, 768, 1024, 1199 and 1440px, with no document overflow. Mobile uses two centered rows, tablet one row; canvas row centers follow the rendered glyph positions.
- Our Solutions is a product showcase with Restaurant POS first, followed by five explicitly labelled placeholder systems: HR, Retail POS, Hotel, Gym and Inventory Management. Only Restaurant POS links to its product site. At 360, 390, 768, 1024 and 1440px, no page overflow or heading/preview overlaps were found. The previous gallery pause control remains. Lint and production build passed.
- FAQ permits one answer open at a time.
- Empty contact submission shows four invalid required fields and a clear error. Valid input while unconfigured reports that details were neither sent nor stored.
- Browser error log was empty during the checked session.

Representative production screenshots are saved locally under the ignored `artifacts/` directory: `texzora-desktop.jpg`, `texzora-mobile.jpg` and `texzora-animated-module-cards.jpg`, `texzora-pixel-module-flow.jpg` and `texzora-ordered-pixel-flow.jpg` and `texzora-five-pixel-items.jpg`. The production homepage returned the expected title and canonical URL and rendered without browser errors.

## Limits and launch prerequisites

- No real email, Redis or CRM credentials were supplied. Email-provider success/failure behavior is covered by mocks; verify actual inbox delivery after configuration. Provider acceptance is distinguished from final delivery.
- Without Redis, rate limits are best-effort per process. Configure shared Redis and trusted proxy headers for public multi-instance/serverless deployment.
- The Restaurant POS destination is a configurable future product domain; this task does not implement that separate website or certify its availability.
- Legal pages are explicitly draft placeholders and need business review before collecting real enquiries.
- Reduced-motion handling and semantic/focus markup are implemented. No formal WCAG audit, screen-reader certification, Lighthouse score or measured Core Web Vitals are claimed.
- No deployment, DNS change or production push was performed.
