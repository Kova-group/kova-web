# Architecture (Kova Web)

## Rendering model

Next.js App Router with **server rendering** for data pages:

- **Marketing home (`/`)** — mostly static content from `lib/site.ts` (nav, FAQ,
  product cards, journey steps) with interactive/animated sections (GSAP,
  React Three Fiber room scene). Client motion components (`PageMotion`,
  `RailMotion`, `HeroStage`, …) enhance but content renders server-side first.
- **Share landings (`/share/[kind]/[id]`, search, category)** — server components
  (`generateMetadata` + page) resolving backend data via `lib/share/data.ts`;
  exactly one OG/Twitter image (generated PNG route or static `og.jpg` fallback).
- **Merchant subdomains** — `proxy.ts` (Next 16 proxy convention) parses the `Host`
  header only (no backend calls) and rewrites recognized paths to the internal
  `/merchant-site/[username]/[[...path]]` route, which reuses the same showroom
  components. The internal route 404s when requested directly; `www`/apex and
  reserved names are never rewritten.
- **Legal/account pages** (`/terms`, `/privacy`, `/account/delete`) — static server
  pages (`LegalLayout`/`LegalToc`, `DeleteAccountFlow` client island for the
  email-code deletion request flow).

`vercel.json` currently sets only `trailingSlash: true` — hosting is plain
server-runtime Next.js on Vercel (or equivalent); there are no rewrites to a static
share page (that older model was removed when per-link metadata landed).

## Key modules

| Path | Responsibility |
|---|---|
| `lib/site.ts` | Site constants: canonical/share origins (`www.kovadml.com`), Android package (`com.kovamarketplace.app`), legal name, contact email, nav, FAQ/product content data |
| `lib/share.ts` | Share URL builder/parser, safe-ID validation, Android `intent://` helper |
| `lib/share/data.ts` | Server retrieval layer: public API fetches (5s timeouts, selective retries), media-host validation, parsing/formatting, public reviews enrichment (tri-state) |
| `lib/share/metadata.ts` | Builds the single OG/Twitter image + canonical/App-Link tags |
| `lib/share/og.tsx` | 1200×630 `ImageResponse` card generation (`/api/og/share/[kind]/[id]`) |
| `lib/share/subdomains.ts` | Trusted-host/DNS-label validation, reserved names, rewrite decisions |
| `lib/share/navigation.ts` | Query parsing; validated local return links (`from` must match the post's merchant) |
| `lib/share/capture.ts` | Capture/share helpers used by showroom detail flows |
| `lib/account-deletion.ts` | Client helpers for the `/account/delete` email-code flow |
| `proxy.ts` | Host-only subdomain rewriting (matcher-scoped) |
| `components/showroom/*` | Merchant showroom UI: profile, listings shelves, search, category grids, post detail, media gallery, reviews section, app handoff, skeletons |
| `components/Share*.tsx` | Share landing pieces (`ShareLanding`, `ShareDetail` fallback, `ShareCta` intent hand-off, `ShareImage` error fallback, `ShareAppLinks`) |
| `components/*` (home) | Marketing sections: `Hero`, `Journey`, `FindIt`, `FurnishIt`, `AskFirst`, `TrustFlow`, `Audience`, `FAQ`, `Download`, `Footer`, `Nav`, `Trust` |
| `app/globals.css` | Global styles + design tokens (`share__*`, `share-detail__*`, showroom), reduced-motion rules |
| `public/brand/` | Official logo variants (`kova-logo-main.svg` canonical 30,567-byte SVG also used by admin/backend docs copies) |
| `public/.well-known/` | `assetlinks.json` (Android) + `apple-app-site-association` (iOS) |

Full share-system decisions (URL contract, media rules, fallback matrix, verification
commands): [share-links.md](share-links.md) — that document is authoritative and this
file intentionally does not restate it.

## Data flow (share/showroom request)

```
Browser/crawler -> proxy.ts (host check; subdomain rewrite only)
  -> Server page (generateMetadata + render)
       -> lib/share/data.ts fetchApi(public backend, 5s timeout)
            - merchant reads: retry once on network/5xx
            - post detail reads: NO retry (backend counts clicks)
            - reviews: best-effort, never blocks render
       -> media URLs validated against trusted hosts before HEAD/fetch
  -> HTML with exactly one og:image; client islands: ShareCta (intent), galleries
```

Failure mapping (implemented in `data.ts`, documented in share-links.md): `400/422` →
invalid ID framing; `404/410` → removed entity; other non-2xx/timeout/malformed →
temporary "Could not load". Money displays convert kobo integers to `₦` only at render.
