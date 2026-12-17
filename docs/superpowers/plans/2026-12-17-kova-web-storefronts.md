# Kova Web Public Storefronts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Merchant subdomains serve SSR storefronts and `/p/{slug}` listing pages with social previews, sharing, and app handoff; backend gains username-resolved public DTO endpoints with strict publication rules.

**Architecture:** Additive backend endpoints in `kova-backend` (new `PublicStorefrontService`, slug + username migrations, two minimal leak fixes) consumed by a fresh Next.js SSR app in `kova-web`. Next middleware rewrites `{username}.kovadml.com` hosts to internal `/storefront/{username}` routes; path-based routes also work for dev/preview/tests.

**Tech Stack:** TypeScript, Express 5, Prisma 7/PostgreSQL (backend); Next.js 15 App Router, React 19 (frontend); Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-17-kova-web-storefronts-design.md`

## Global Constraints

- Marketing site `www.kovadml.com` untouched; no dashboard, editing, auth, checkout, payment, or chat code.
- Only `status=PUBLISHED AND visibility=PUBLIC AND isDeleted=false` listings are public; merchant user must not be deleted.
- Product/listing URLs: `/p/{slug}` on the merchant subdomain; slug unique per merchant; Post UUID also resolves.
- No invented iOS store URL, bundle ID, or universal-link claim — env-driven with "unconfigured" fallbacks.
- Existing backend endpoint shapes unchanged except documented leak fixes (owner still sees own drafts).

## Review Focus

- Unknown/reserved subdomain (e.g. `api.`, `www.`) → never resolves to a merchant; shows Return-to-Kova state.
- Listing slug from merchant A requested under merchant B's host → 404, never cross-serves.
- Draft/private/deleted listing UUID fetched unauthenticated → 404 (existing single-post endpoint after fix).
- Crawler fetch (no JS) of `/p/{slug}` → OG/Twitter/canonical present in initial HTML.
- Username collision/empty-string users at migration → report produced, no account lost, partial unique index only where safe.

---

### Task 1: Backend username + slug utilities

**Files:**
- Create: `kova-backend/src/shared/storefront.ts`
- Modify: `kova-backend/src/Users/users.schema.ts` (username fields use shared validator)
- Test: `kova-backend/tests/storefront.test.ts`

**Interfaces:**
- Produces: `normalizeUsername(value: string): string`; `isValidUsername(value: string): boolean` (pattern `^[a-z][a-z0-9_-]{2,29}$` after normalize); `RESERVED_USERNAMES: ReadonlySet<string>`; `isReservedUsername(value: string): boolean`; `slugifyTitle(title: string): string`; `makeUniqueSlug(base: string, taken: ReadonlySet<string>): string`.

- [ ] Step 1: Write failing tests for normalization (case/whitespace/NFKC), validity (too short, leading digit, spaces), reserved names (`www`, `api`, `p`), slugify (`"Handmade Leather Bag!"` → `handmade-leather-bag`, empty → `listing`), dedupe (`bag`, `bag` → `bag-2`).
- [ ] Step 2: Run `npx vitest run tests/storefront.test.ts` — expect FAIL (module missing). Add `vitest` devDependency and `test` script (`vitest run`) in `kova-backend/package.json`.
- [ ] Step 3: Implement `src/shared/storefront.ts`; wire `completeUserProfileSchema`/`updateUserSchema` username fields through `z.string().transform(normalizeUsername).refine(isValidUsername && !reserved)` with clear messages.
- [ ] Step 4: Run tests — expect PASS. Run `npx tsc --noEmit` (needs `prisma generate` done once with dummy DATABASE_URL as in Dockerfile).
- [ ] Step 5: Commit in backend repo: `feat(public): username normalization + slug utilities`.

### Task 2: Backend schema — Post.slug + username uniqueness

**Files:**
- Modify: `kova-backend/prisma/schema.prisma` (`Post.slug String?`, `@@unique([userId, slug])`, `@@index([userId, slug])`)
- Create: `kova-backend/prisma/migrations/20261217_public_storefronts/migration.sql`
- Create: `kova-backend/docs/public-storefronts.md` (endpoint contract + pre-flight collision report query)

**Interfaces:**
- Produces: `Post.slug` (stable, set at creation); partial unique index on `lower("username")` where `username IS NOT NULL AND username <> '' AND NOT "isDeleted"`.

- [ ] Step 1: Write migration SQL: (a) report queries as comments; (b) `UPDATE "User" SET username=NULL WHERE username=''`; (c) normalize `lower(trim(username))`; (d) dedupe remaining collisions per lowercase group keeping earliest `createdAt`, suffix `-2…` (documented in SQL comments — run report first in prod); (e) `ADD COLUMN slug`, backfill from Product.productName / Property.listingName with per-merchant dedupe via window function, fallback `'listing-' || left(id,8)`; (f) create partial unique index. Prisma schema mirrors column/unique for client types.
- [ ] Step 2: `npx prisma generate` + `npx tsc --noEmit`.
- [ ] Step 3: In `PostService.create`, set `slug` via `makeUniqueSlug(slugifyTitle(name), taken)` queried per merchant inside the create transaction path. Listing name = productName or listingName by type.
- [ ] Step 4: Verify with a local Postgres if available (`docker compose` in `infra/` is heavy; otherwise at least `prisma validate` + SQL review). Record which verification ran in the docs file.
- [ ] Step 5: Commit: `feat(public): post slugs + username uniqueness migration`.

### Task 3: Backend public storefront endpoints + leak fixes

**Files:**
- Create: `kova-backend/src/Public/public.storefront.service.ts`, `kova-backend/src/Public/public.storefront.controller.ts`, `kova-backend/src/Public/public.storefront.schema.ts`
- Modify: `kova-backend/src/Public/public.routes.ts` (register 3 routes), `kova-backend/src/Merchant/merchant.service.ts` (guard `subscriptions[0]`), `kova-backend/src/Posts/post.service.ts` (`get` owner/public rule)
- Test: `kova-backend/tests/public-storefront.test.ts` (DTO shaping + predicate unit tests with mocked prisma)

**Interfaces:**
- Consumes: Task 1 utils, Task 2 `Post.slug`.
- Produces: `PublicStorefrontService.getStorefront(username): Promise<PublicMerchantDTO | null>`; `listListings(username, {page, limit, q?}): Promise<{data, page, limit, hasNext, total} | null>`; `getListing(username, slugOrId): Promise<PublicListingDetailDTO | null>`. Routes: `GET /api/v1/public/storefronts/:username[/listings[/:slugOrId]]`, `:username` validated by Task 1 rules, `:slugOrId` = slug or UUIDv7.

- [ ] Step 1: Write failing tests: normalizes username before lookup; returns null for unknown/deleted/non-merchant; listing predicate includes PUBLISHED/PUBLIC/not-deleted (assert generated where-shape via mock capture); wrong-merchant slug → null; DTO excludes email/phone.
- [ ] Step 2: Run `npx vitest run tests/public-storefront.test.ts` — expect FAIL.
- [ ] Step 3: Implement service/controller/schema/routes. Reuse `bigintToSafeNumber`. Verified badge = active VERIFICATION subscription exists. Fix `getDetails` crash (`subscriptions[0]?.plan.name`) and `PostService.get` (non-owner requires PUBLISHED+PUBLIC).
- [ ] Step 4: Run tests + `npx tsc --noEmit` + `npm run build` — expect PASS.
- [ ] Step 5: Commit: `feat(public): public storefront endpoints + visibility leak fixes`.

### Task 4: Frontend scaffold + libs

**Files:**
- Create in `kova-web`: `package.json` (Next 15.5, React 19, lucide-react), `next.config.mjs` (remotePatterns for backend media hosts), `tsconfig.json`, `src/app/layout.tsx`, `src/app/globals.css` (ported tokens), `src/lib/types.ts`, `src/lib/api.ts`, `src/lib/appLinks.ts`, `src/lib/format.ts`, `.env.example`
- Test: `tests/appLinks.test.ts` (vitest)

**Interfaces:**
- Produces: `fetchStorefront(username)`, `fetchListings(username, {page,limit,q})`, `fetchListing(username, slugOrId)` returning `{ok:true,data} | {ok:false,status}`; `buildOpenInAppUrl({postId, username, origin?}): string`; `buildContinuePath({postId, username}): string`; `buildWhatsAppShareUrl({title,url}): string`; env keys per spec.

- [ ] Step 1: Write failing appLinks tests: android intent contains package + fallback when package set; no invented iOS URL when `NEXT_PUBLIC_IOS_APP_STORE_URL` unset (returns continue path); play deferred referrer carries productId/username/returnPath.
- [ ] Step 2: Run tests — expect FAIL.
- [ ] Step 3: Scaffold app + libs; port formatting helpers from reference (`formatNaira`, initials) without demo data.
- [ ] Step 4: Run tests + `npx tsc --noEmit`.
- [ ] Step 5: Commit: `feat(web): scaffold SSR app + api/app-link libs`.

### Task 5: Frontend middleware + pages

**Files:**
- Create: `kova-web/middleware.ts`, `src/app/storefront/[username]/page.tsx`, `src/app/storefront/[username]/loading.tsx`, `src/app/storefront/[username]/p/[slug]/page.tsx`, `src/app/storefront/[username]/p/[slug]/loading.tsx`, `src/app/app/continue/page.tsx`, `src/app/not-found.tsx`, `src/components/ListingCard.tsx`, `src/components/ShareActions.tsx`, `src/components/OpenInApp.tsx`, `src/components/MerchantHeader.tsx`, `public/og-default.svg`

**Interfaces:**
- Consumes: Task 4 libs. Middleware: single-label subdomain (not reserved, not `www`/apex) → rewrite to `/storefront/{sub}{path}`; `/p/{slug}` preserved. Pages use `generateMetadata` from fetched DTOs; canonical = `https://{username}.{ROOT_DOMAIN}/…` where `ROOT_DOMAIN` env (default `kovadml.com`, localhost handling for dev).

- [ ] Step 1: Implement middleware (host parse, reserved set shared values, port stripping, `x-forwarded-host` support).
- [ ] Step 2: Implement storefront page (header, grid, `?q=` search form server-side, empty/error states with Return to Kova `https://www.kovadml.com/`).
- [ ] Step 3: Implement listing page `/p/{slug}` (gallery, type-specific fields, merchant link-back, share + Open-in-Kova), not-found handling via `notFound()`, metadata (title/description/canonical/OG/Twitter, noindex on miss).
- [ ] Step 4: Implement `/app/continue` interstitial + share client island (copy, `navigator.share`, WhatsApp `wa.me` intent).
- [ ] Step 5: `npm run build` — expect PASS. Commit: `feat(web): storefront + listing pages, host routing, sharing`.

### Task 6: E2E verification (Playwright + stub API)

**Files:**
- Create: `kova-web/playwright.config.ts`, `kova-web/tests/e2e/stub-api.mjs`, `kova-web/tests/e2e/storefront.spec.ts`, `kova-web/tests/e2e/listing.spec.ts` (or combined spec file)

**Interfaces:**
- Stub API implements Task 3 DTO shapes on a local port; Playwright `webServer` boots stub + Next dev/prod server. Host-header tests set `Host: amara.kovadml.com`.

- [ ] Step 1: Write specs: storefront renders merchant + listings; unknown username shows unavailable state; empty catalogue state; listing page metadata (assert raw HTML contains `og:title`, canonical); wrong-merchant slug 404s; share copy yields canonical URL; reserved host (`api.`) does not render storefront; 390×844 viewport smoke.
- [ ] Step 2: Run `npx playwright test` — fix failures until PASS. Run `npm run build`, backend `npm test` + `npm run build`.
- [ ] Step 3: Screenshots (storefront + listing, desktop + mobile) saved under `docs/screenshots/` for the report.
- [ ] Step 4: Commit: `test(web): playwright storefront/listing coverage`.

### Task 7: Docs + rollout notes

**Files:**
- Create: `kova-web/docs/INFRA.md` (wildcard DNS/TLS steps, AASA/assetlinks requirements, store-listing verification checklist, outstanding owner inputs), `kova-web/README.md`, backend docs update from Task 2.

- [ ] Step 1: Write INFRA.md with exact outstanding configuration (iOS bundle ID/store URL, Android fingerprints, wildcard cert) — no invented values.
- [ ] Step 2: Final verification run: backend tests/build, frontend tests/build/typecheck, Playwright.
- [ ] Step 3: Push branches (`feat/public-storefronts` in both repos); open PRs if auth allows; do not merge/deploy infra without owner authorization.

---

## Self-review

- Spec coverage: storefront ✓ (T3/T5), product/listing pages ✓ (T3/T5), slugs ✓ (T1/T2), username uniqueness ✓ (T1/T2), sharing ✓ (T5), metadata/SEO ✓ (T5), app handoff ✓ (T4/T5), error states ✓ (T5), subdomain routing ✓ (T5) + infra doc (T7), testing ✓ (T1/T3/T4/T6), marketing untouched ✓ (no www routes).
- Gaps to watch during execution: prod username collision report must be reviewed before applying migration (documented, non-code gate); property detail rendering fields pinned in T5 step 3.
- Type consistency: DTO names and lib signatures defined in Task 3/4 Interfaces and reused verbatim in T5/T6.
