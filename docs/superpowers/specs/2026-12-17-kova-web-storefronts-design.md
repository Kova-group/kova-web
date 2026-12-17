# Kova Web — Public Storefronts Design

Date: 2026-12-17
Status: Approved by product owner (Approach A, slug URLs, products + properties, build now)

## Intent

A public, shareable storefront layer on merchant subdomains (`amara.kovadml.com`,
`amara.kovadml.com/p/handmade-leather-bag`) that showcases a merchant's published
listings and hands visitors off to the Kova mobile app. Not a marketing site
(`www.kovadml.com` untouched), not a dashboard, no checkout/editing/onboarding.

Why now: merchants need links they can paste into WhatsApp/social that render a
rich preview and work without the app installed.

## Goals

- SSR storefront + listing pages with crawlable Open Graph/Twitter/canonical metadata.
- Merchant resolution by normalized username; listing resolution by slug (or Post UUID) scoped to that merchant.
- Public-only data: `status=PUBLISHED AND visibility=PUBLIC AND isDeleted=false`, merchant user not deleted, merchant record exists.
- Sharing: copy link, Web Share API, WhatsApp intent.
- App handoff: centralized env-driven link builder; Android intent + Play deferred referrer today; iOS/universal-link hooks documented as unverified until real IDs exist.
- Unknown/private merchant and missing/unpublished listing pages with correct status and "Return to Kova" → https://www.kovadml.com/.

## Non-goals / anti-goals

- No marketing pages, dashboard, profile/product editing, auth flows, checkout, payments, chat.
- Failure = exposing drafts/private/deleted data, inventing fields (bio, reviews, stock beyond backend), or claiming store/deferred-link behavior that is not configured.

## Constraints from audit (verified 2026-12-17)

- Backend: Express 5 + Prisma/Postgres. `Merchant.id = User.id`. `Post` is the listing; `Product.id = Property.id = Post.id` (UUIDv7). No slug column. `User.username` nullable, default `""`, no uniqueness/normalization anywhere it is written.
- Correct public rule exists in the explore feed (`PostFeedService`): PUBLISHED + PUBLIC + not deleted. Merchant posts/detail/single-post endpoints do **not** apply it (leak). `MerchantService.getDetails` crashes when no ACTIVE VERIFICATION subscription exists (`subscriptions[0]` unguarded) and counts all posts.
- Reference frontend (`Gare-maker/kova-for-web`): disconnected demo (own JSON DB, invented data, checkout/chat/payments). Reusable: storefront/product UI patterns, share modal, `deepLink.ts` logic. Its iOS store URL (`id6504000001`) treated as placeholder/unverified.
- Marketing site fetched: "launching soon", store buttons unlinked in page content. Android package `com.kovamarketplace.app` corroborated (reference intent + backend audience). No verified iOS bundle/store ID, no universal-link/App-Link files, no deferred-link verification.
- Hosting: backend nginx serves `api/minio/console` with single-host certs; no wildcard DNS/TLS anywhere in repo. Wildcard `*.kovadml.com` is an infra step (DNS + wildcard TLS at the frontend host, e.g. Vercel) requiring owner authorization; code must work and be testable before that lands.
- No tests exist in backend or reference frontend.

## Approaches considered

- **A (chosen):** Fresh Next.js SSR app in `Kova-group/kova-web` + small backend additions (username normalization/uniqueness, Post slug, username-resolved public DTO endpoints). Crawlable previews; one careful migration.
- **B:** Same with UUID-only product URLs. Saves slug migration; ugly share links. User chose slugs.
- **C:** Client-only SPA. Rejected: unreliable social previews.

## Design

### Backend (kova-backend)

New public endpoints (existing endpoints untouched except the two leak fixes noted):

- `GET /api/v1/public/storefronts/:username` → public merchant DTO or 404.
- `GET /api/v1/public/storefronts/:username/listings?page&limit&q` → paginated published/public listings (PRODUCT and PROPERTY posts) for that merchant.
- `GET /api/v1/public/storefronts/:username/listings/:slugOrId` → listing detail within merchant scope or 404 (wrong-merchant slug = 404, never cross-serve).

DTOs contain only public fields: merchant display name (firstname+lastname or username), username, avatar, category name, rating/count, follower count, verified badge (active VERIFICATION subscription exists), deals count; listings: id, slug, type, title, description, media, thumbnail, price/rent fields per type, condition, quantityAvailable (product), category, location, createdAt. No email/phone/storage/payment/subscription internals.

Rules in services (new `PublicStorefrontService`, reusing `PostFeedService`'s predicate as constants):

- Merchant: `username` normalized match (lowercase), `merchant` exists, `isDeleted=false`. No storefront-private flag exists in schema → private storefront is expressed by unresolvable username / deleted account; documented.
- Listings: `status=PUBLISHED AND visibility=PUBLIC AND isDeleted=false AND userId=merchantId`. Pagination like existing (`page/limit/hasNext/total`).
- Slug: `Post.slug String?` + `@@unique([userId, slug])`. Generated at create from product/listing name (`slugify` + `-2`, `-3`… per merchant). Backfill migration assigns slugs to existing posts (name-derived, deduped per merchant; fallback `listing-<short-id>`). Slug changes later: keep old slugs resolving — store `previousSlugs`? V1: slug set at creation, mutable only via regenerating on rename **not** implemented; slug is stable (documented). Detail endpoint accepts slug **or** UUID for backward compat.

Username enforcement:

- `normalizeUsername`: trim, lowercase, NFKC. Valid pattern: `^[a-z][a-z0-9_-]{2,29}$` for new writes... but existing usernames may violate (display names with spaces). Migration: backfill `username = lower(username)`; reserve-blocklist check; unique index. For collisions/empty (non-merchant users default `""`): migration converts empty → NULL and dedupes by appending `-<shortid>` only where needed, **report-first**: migration includes a pre-check query output in docs; SQL uses a partial unique index `... WHERE username IS NOT NULL AND username <> '' AND NOT isDeleted`? Prisma `@unique` cannot express partial — use raw SQL migration adding partial unique index on `lower(username)`. App-level: validate on complete-profile/update with zod regex + reserved list, reject conflicts with 409. Reserved: www, api, app, admin, mail, minio, console, staging, dev, support, help, kova, blog, dashboard, login, signup, auth, static, assets, p, store, s (single-label hostnames that would collide with infra/routes).
- All username writes normalize before save (`MerchantService.updateMerchant` + user service paths funnel through it — verify funnel; add normalization in `updateMerchant` and in complete-profile DTO handling).

Leak fixes (minimal, owner-preserving):

- `PostService.get(postId, userId)`: if viewer is not the owner, require PUBLISHED+PUBLIC. (Existing behavior returned drafts to anyone who knew the UUID.)
- `MerchantService.getDetails`: guard `subscriptions[0]` (has crash bug); keep semantics otherwise.
- New endpoints do not reuse leaky `getMany`; they use the strict predicate.

### Frontend (kova-web, Next.js 15 App Router, SSR)

Routes (internal) and host mapping (middleware):

- `https://{username}.kovadml.com/` → rewrite `/storefront/{username}`
- `https://{username}.kovadml.com/p/{slug}` → rewrite `/storefront/{username}/p/{slug}`
- Path-based access on any host also works: `/storefront/{username}` (local dev, previews, tests).
- `www`/apex/reserved subdomains: no rewrite (marketing/other services own them); reserved single labels never resolve to merchants even if a user somehow has that username.

Pages:

- Storefront: merchant header (avatar, display name, @username, category, verified badge, rating when present), listing grid (cards: image, title, price/rent, condition/season?, location), empty state, error/unavailable state with Return to Kova. Search within catalogue via `?q=` server-side.
- Listing detail `/p/{slug}`: gallery (first media + thumbs), title, price, description, condition/quantity (product) or rent/fees/amenities (property), location, category, merchant card linking back to storefront, Share actions (Copy, Share…, WhatsApp), prominent **Open in Kova** CTA. Missing/unpublished → not-found page (404), noindex.
- `/app/continue?listing=<postId>&merchant=<username>`: interstitial that attempts app open then offers store buttons (adapted from reference behavior, data-driven).

Metadata: `generateMetadata` per route from server-fetched DTO; absolute canonical on the merchant host; OG image = listing media[0] or merchant avatar or `/og-default.png` fallback (no invented product imagery); `robots: noindex` on not-found/error states.

App links (`src/lib/appLinks.ts`, single builder, env-driven):

- `NEXT_PUBLIC_KOVA_APP_SCHEME` (default `kova`), `NEXT_PUBLIC_ANDROID_PACKAGE` (default `com.kovamarketplace.app`), `NEXT_PUBLIC_PLAY_STORE_URL`, `NEXT_PUBLIC_IOS_APP_STORE_URL` (unset → iOS falls back to `/app/continue` explainer, never an invented URL), `NEXT_PUBLIC_UNIVERSAL_LINK_BASE` (unset until App Links/AASA verified).
- `buildOpenInAppUrl({postId, username})`: universal link if configured; else Android intent (`intent://...#Intent;scheme=kova;package=...;S.browser_fallback_url=<play deferred>`); else custom scheme; iOS → `/app/continue`.
- `buildDeferredPlayUrl(...)` with `referrer` productId/merchant/returnPath (same as reference). Documented unverified until Play listing + install-referrer handling in app confirmed.

Caching/perf: `force-static`? No — data changes; use `revalidate = 60` on storefront/listing pages (ISR) with `Cache-Control` via Next defaults; `no-store` on error states. Images via `next/image` with MinIO/S3 remote patterns from backend media URLs; `images.unoptimized` avoided (reference had it on — we configure remotePatterns instead). Minimal client JS: share/copy/app-open are small client islands; catalogue/detail mostly RSC.

Styling: port reference visual direction (Nunito Sans, clean cards, shimmer skeletons, category shelves) into fresh CSS modules/globals in kova-web; no dashboard/checkout/chat components.

### Infra (documented, not executed without authorization)

- DNS: wildcard `*.kovadml.com` A/CNAME → frontend host; wildcard TLS cert; keep `www` on marketing, `api` on backend.
- App Links: `/.well-known/assetlinks.json` (Android, needs SHA-256 fingerprints) and `apple-app-site-association` (needs Team ID + bundle ID) served from merchant host root; mobile-side config in app repo (out of scope to edit here).

## Testing

- Backend unit (vitest added): username normalization/validation/reserved, slugify + per-merchant dedupe, public predicate shaping (service tests with mocked prisma where feasible).
- Frontend: typecheck + build; Playwright with stub API (route fixtures) covering storefront hit/miss/empty, listing hit/miss/wrong-merchant, metadata assertions, share URL, app-link builder outputs, reserved-host behavior, mobile viewport.
- Regression: backend `tsc` build; existing endpoint shapes unchanged (new routes additive; two leak fixes covered by unit tests).

## Rollout order

1. Backend: slug + username migrations (report-first), public endpoints, leak fixes, unit tests.
2. Frontend: scaffold, lib (api client, appLinks, format), middleware, pages, metadata, share, continue page.
3. Verify: builds, unit, Playwright (desktop + 390px), screenshots.
4. Docs: DNS/TLS/app-link runbook with exact outstanding config; push branches, open PRs (no force-push).

## Open items needing owner/infra (non-blocking for code)

- Real iOS bundle ID + App Store URL; Play listing confirmation; Android SHA-256 fingerprints; wildcard DNS/TLS authorization; production username-collision report review before migration deploy.
