# API integration (Kova Web)

This frontend reads **public backend endpoints only** — no tokens, no authenticated
writes. Chat, payments, follows, and account actions happen in the mobile app via
handoff. Backend base: `KOVA_API_BASE_URL` (default `https://api.kovadml.com/api/v1`,
see `lib/share/data.ts`). Authoritative endpoint contract: backend repo
`docs/api/public-and-storefronts.md`; share-specific usage rules:
[share-links.md](share-links.md#backend-contract).

## Endpoints consumed (server-side, via `lib/share/data.ts`)

| Endpoint | Used for | Notes |
|---|---|---|
| `GET /public/merchants/:merchantId/posts?page&limit&q` | Showroom cards + pagination (`data.data` + `page/limit/hasNext/total`) | See visibility caveat below |
| `GET /public/merchants/:merchantId` | Merchant profile (name, username, avatar, rating, plan, category, counts) | Badge mapping: GOLD/ELITE→gold, STANDARD→blue, else none |
| `GET /public/merchants?page=1&limit=50&q=<username>` | Exact-username lookup for subdomains/share resolution | Web layer exact-matches; scans ≤10 pages, fails closed on ambiguity |
| `GET /posts/post/:postId` | Listing detail resolution for share landings | **No automatic retry** (backend counts detail GETs as clicks) |
| `GET /posts/post/:postId/review?page=1&limit=10` | Public reviews + rating summary on share/showroom | Best-effort tri-state (`ok`/`empty`/`error`); failure never breaks the page |

Also used per share-links.md: merchant posts `limit=1` probe to infer showroom/invite
app routes. Category filtering is **not** a backend param — the web layer scans
merchant post pages (50 at a time, ≤50 pages), dedupes, and paginates 20/page;
incomplete scans error instead of truncating silently.

## Visibility caveat (read before building new public surfaces)

Backend public storefront endpoints (`/public/storefronts/*`) apply the strict
predicate `PUBLISHED + PUBLIC + not deleted`. The older
`GET /public/merchants/:merchantId/posts` (consumed by showrooms above) historically
filtered only on `isDeleted:false` — drafts/non-public posts could appear in its
results. The backend domain doc flags this in detail; new public features should
prefer the storefront endpoints, and showroom consumers should filter defensively
until the backend tightens the legacy route.

## Fetch discipline

- **Timeouts:** API requests and media HEAD checks — 5s each.
- **Retries:** merchant reads retry once after network failure/5xx; post detail reads
  never auto-retry (click counting). Reviews fetch is best-effort single-shot.
- **Failure mapping:** `400/422` → invalid ID; `404/410` → removed entity; other
  non-2xx/timeout/malformed → temporary failure page (with `og.jpg` fallback metadata).
- **User agent:** `KovaLinkPreview/1.0 (+https://www.kovadml.com)`.
- **IDs:** validated before use (`lib/share.ts` safe-ID rules); prices are kobo
  integers formatted with `₦` at display only.

## Media trust rules

Server-side fetch/HEAD is allowed only for `https` URLs on `minio.kovadml.com` or
hosts listed in `KOVA_MEDIA_HOSTS`. Video URLs (path/extension rules in
[share-links.md](share-links.md#media-rules)) never become `og:image`; the first
non-video media item returning `image/*` on HEAD wins, else static `og.jpg`.
Client `<img>` rendering additionally has error fallbacks (`ShareImage`,
`ListingImage`). Never render unvalidated remote URLs server-side.
