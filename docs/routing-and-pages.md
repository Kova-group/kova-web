# Routing & pages (Kova Web)

All routes are server-rendered (App Router). Trailing slashes are canonical
(`vercel.json: trailingSlash: true`; Next config in `next.config.mjs`).

## Marketing & legal

| Route | Page | Data / notes |
|---|---|---|
| `/` | Marketing home (`app/page.tsx`) | Static content from `lib/site.ts` + animated sections; OG/Twitter metadata from `app/layout.tsx` (canonical per page, default OG `/og.jpg`) |
| `/terms` | Terms (`app/terms/page.tsx`) | Static legal page (`LegalLayout`/`LegalToc`) |
| `/privacy` | Privacy policy (`app/privacy/page.tsx`) | Static legal page |
| `/account/delete` | Account deletion (`app/account/delete/page.tsx`) | `noindex`; email + 4-digit code flow (`DeleteAccountFlow`) requesting backend account deletion; explains what is deleted vs retained |

## Share landings (www host)

Canonical origin is always `https://www.kovadml.com` (Android intent filter scoped to
`www`; apex is not used for share links).

| Route | Purpose |
|---|---|
| `/share/` | Static fallback for malformed links with no kind/id |
| `/share/[kind]/[id]/` | Resolved landing — kinds: `property`, `product`, `post` (web-only, mapped by actual post type), `agent`, `seller`, `showroom`, `invite`. Merchants render the showroom; listings render detail. Includes rating summary + public reviews section (best-effort) |
| `/share/[kind]/[id]/search/?q=…` | Merchant-scoped server search (300ms debounce, Enter submits, clear preserves category) |
| `/share/[kind]/[id]/category/[category]/` | Category grid + pagination (web-layer scan over merchant posts, 50/page up to 50 pages) |
| `/api/og/share/[kind]/[id]/` | Generated 1200×630 PNG OG card; falls back to static `og.jpg` on generation failure |

Share pages are `noindex, follow` with exactly one `og:image`. Detail links disable
prefetch (backend records post-click interactions on detail GETs) and carry a
validated `from` return path (must belong to the post's actual merchant).

## Merchant subdomains (`{username}.kovadml.com`)

Handled by `proxy.ts` rewrites into the internal route — the browser URL never changes:

| Public (subdomain) path | Internal route | Screen |
|---|---|---|
| `/` | `/merchant-site/[username]` | Merchant profile + category shelves |
| `/search/?q=…` (or `?category=…`) | `/merchant-site/[username]/[[...path]]` | Merchant search |
| `/category/<Category>/` | same | Category grid |
| `/share/product/:id/` or `/share/property/:id/` | same | Listing detail + capture flow |

Rules: only DNS-compatible usernames (1–63 chars, letters/digits/hyphens) get a
subdomain; underscores/spaces/dots keep the long share link. Resolution requires a
single exact case-insensitive username match (never first ranked result). Reserved
infra labels never resolve. The internal `/merchant-site/...` path requested directly
on `www` returns `404`. Canonical/OG/app-handoff URLs always stay on
`www.kovadml.com/share/...` (no wildcard app-link registration).

Local: `http://<username>.localhost:3000/` in dev (see [setup.md](setup.md)).

## Static / well-known

| Path | Purpose |
|---|---|
| `/brand/*`, `/og.jpg`, `/assets/images/*`, `/hero/*` | Brand assets, static OG fallback, optimized imagery |
| `/.well-known/assetlinks.json` | Android App Links (Play signing SHA-256; must serve 200 `application/json`, no redirect) |
| `/.well-known/apple-app-site-association` | iOS Universal Links for `/share/*` (bundle `88PZ3XH8W9.com.kovamarketplace.app`) |

Verification commands for all of the above: [share-links.md](share-links.md#verify-after-deploy).
