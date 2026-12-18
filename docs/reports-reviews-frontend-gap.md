# Reports & Reviews — Frontend Gap Analysis

Status: **implemented** (read-only display shipped on `feat/reports-reviews`;
submission remains app-only by design — see "Proposed frontend work" for the
as-built shape). Originally documented 2026-12-18 as a gap during the
backend-only phase; implemented in the follow-up phase.
Backend companion: `kova-backend` branch `feat/reports-reviews` (PR #9).

## Summary

The backend already implements Reviews and Reports end to end for the mobile
app. This web app (marketing landing + share/showroom pages) exposes only a
merchant-level aggregate rating. There are no review lists, no post rating
summaries, and no report/review submission UI on the web — and submission
cannot be added honestly today because the web app has **no session/auth**:
all write endpoints require a Bearer token that only the mobile app holds.
The established web pattern for account actions is the app handoff
(`shareUrl` deep link + `AppHandoff` / `ShareCta`), which is what any future
"rate / report" affordance must use until a web session design exists.

## Current state (this repo)

| Surface | Today | Evidence |
|---|---|---|
| Share post page | No rating, no reviews | `components/ShareDetail.tsx` renders title/price/description/facts only; `parsePost` in `lib/share/data.ts` does not read rating fields |
| Showroom post detail | No rating, no reviews | `components/showroom/PostDetail.tsx` (media, price, facts, fees, share/capture, `AppHandoff`) |
| Share merchant profile | Aggregate `Rating` fact only (no review count) | `lib/share/data.ts` `resolveMerchantShare` pushes `Rating` when `rating > 0`; `ShareDetail` stats strip |
| Showroom merchant profile | No rating shown | `components/showroom/MerchantShowroom.tsx` header shows avatar/name/category only |
| Marketing landing | Demo app screenshots contain fake ratings | `components/AppScreens.tsx` — marketing imagery, out of scope, left untouched |
| Report anything | Missing everywhere | No report button/dialog on any page; `lib/site.ts` copy mentions reporting abuse to `admin@kovadml.com` (email, not in-app) |

Note: the sibling `kova-web` repo (username-based storefront, currently
uncommitted locally) has the same gap plus two defects of its own — it renders
`0.0 ★` for unrated merchants (`rating ?? 0`) and carries a dead
`initialReviews={[]}` prop. It is not the target of this change.

## Backend surface already available (public reads)

All read endpoints below are public (no token) and already used or usable by
this app's server-side fetchers. Shapes verified against
`kova-backend` `master` + `feat/reports-reviews` fixes.

| Endpoint | Returns | Notes |
|---|---|---|
| `GET /api/v1/posts/post/:postId` | Post detail incl. **`ratingAvg`, `ratingCount`** (added by the backend change) | `PostService.get`; non-public/deleted posts 404 for anonymous callers |
| `GET /api/v1/public/merchants/:merchantId` | Merchant incl. **`ratingCount`** (added) alongside `rating` | `MerchantService.getDetails` |
| `GET /api/v1/posts/post/:postId/review?page=&limit=` | `{ reviews: [{id, rating, comment, updatedAt, reviewer:{id, firstname, lastname, username, profilePicture}, post:{ratingAvg, ratingCount}}], page, total }`, newest first | `limit` ≤ 50. 404 when the post is not publicly visible |
| `GET /api/v1/merchants/:merchantId/review?page=&limit=` | `{ reviews: [{reviewerId, reviewer, reviewerPfp, rating, comment, modifiedLast}], merchant: {id, name, profilePicture, rating, ratingCount}, page, count, total }` | Empty case now returns the same envelope with `reviews: []` (was `{}`); 404 when the merchant does not exist |

Write endpoints (**not callable from web — Bearer required, mobile only**):
`POST /posts/post/:postId/review`, `POST /merchants/:merchantId/review`,
`POST /posts/post/:postId/report`, `POST /users/:userId/report`.
Report reasons (single tag + free text ≤ 600 chars) mirror the mobile
`ReportMisconductSheet`; reviews are integer 1–5 stars with an optional
comment ≤ 500 chars, one per user per post and per merchant. In the mobile
app, "Leave a review" is payment-gated in the client (buyer chat only);
reporting is deliberately **not** payment-gated and is hidden for the
listing owner.

## Proposed frontend work (future change, not this one)

1. **Data layer (`lib/share/data.ts`)**
   - Read `ratingAvg`/`ratingCount` in `parsePost`; read `ratingCount` in
     `resolveMerchantShare` (fact becomes e.g. `4.8 (12 reviews)`).
   - Add defensive server fetchers modeled on `fetchApi` + `parsePost`
     conventions: `fetchPostReviews(postId, page, limit)` and
     `fetchMerchantReviews(merchantId, page, limit)` returning a tri-state
     (`ok` with items / `ok` empty / `error`). Never render an error as the
     empty state. Cap comment length, validate avatar URLs through the
     existing `trustedMediaUrl`.
2. **Post pages (`PostDetail`, share `ShareDetail` post branch)**
   - Rating summary under the price when `ratingCount > 0`:
     stars + average + `(count)` with a text alternative for screen readers.
   - Reviews section after amenities/fees: reviewer display name, avatar or
     initials, star row, comment, date. Empty state: “No reviews yet.”
     Fetch error: omit the section entirely.
3. **Merchant pages (`MerchantShowroom`, share profile branch)**
   - Rating + count in the profile header/stats when present.
   - Merchant reviews section below the catalogue/stats.
4. **Rate / report affordances (handoff, not forms)**
   - “Rate this listing in the Kova app” / “Report this listing” links using
     the existing `appUrl` deep link (`shareUrl`) rendered through
     `AppHandoff` conventions. Do not build submission forms, fake success
     states, or a parallel web login. Revisit only if a web session product
     decision is made.
5. **Styling/a11y**: reuse `Showroom.module.css` and the global share-detail
   styles; real `<a>`/`<button>` elements, visible focus, ≥40px targets,
   decorative stars `aria-hidden` with adjacent text, alt text on avatars.
6. **Tests**: extend `scripts/test-share.mjs` fetch-stub cases for the new
   parsers (populated / empty / error / malformed payloads), plus
   `pnpm check` (typecheck + lint), `pnpm build`, and a browser pass at
   desktop and 390px widths against a stub API.

## Privacy boundaries

- Public pages may show: reviewer display name, avatar, rating, comment, date.
- Never expose: who reported what, report reasons/tags/status, resolver or
  moderation notes, reviewer email/phone (backend selects do not include them).
- Comments render as React text (escaped); no HTML injection path.

## Open decisions (not settled by current code)

1. Should the backend verify purchase before accepting a review? Mobile
   enforces payment-gating client-side; backend semantics (which order status
   counts) are undecided. Until decided, the backend only guarantees
   auth + one-review-per-user-per-target + no self-reviews.
2. Should web ever host review/report submission? Requires a session design;
   currently out of scope by the storefront spec (no auth flows on web).
3. Review sorting beyond newest-first (backend returns newest first; a sort
   parameter would be a new API decision).
4. Whether resolving a report should trigger downstream effects (hide post,
   sanction user). Backend currently records status + audit only; no
   automatic suspension/removal. Any such policy is a product decision.

## Acceptance checklist for the future frontend change

- [x] Post and merchant rating summaries render only when count > 0.
- [x] Review lists render real API data; empty and error states are distinct
  (fetch errors omit the section; empty renders “No reviews yet”).
- [x] Rate/report controls deep-link into the app; no fake forms or buttons.
- [x] No reporter/moderation data is reachable from public pages.
- [x] `pnpm test:share` (25/25), `pnpm check`, and `pnpm build` pass; browser
  pass done against a stub API (share post + merchant pages, 390px).
- [x] Marketing landing page untouched.

As built: `lib/share/data.ts` parses `ratingAvg`/`ratingCount` from post and
merchant payloads and fetches the first page of public reviews
(`ShareReviewsResult` tri-state); `components/showroom/ReviewsSection.tsx`
renders summaries/lists in both showroom and share themes; wired into
`PostDetail`, `ShareDetail` (post + profile), and `MerchantShowroom`.
Subdomain showroom route was verified by build/unit coverage only (local
subdomain rewriting requires non-production mode).
