# Testing (Kova Web)

## Static gates

```bash
pnpm check        # pnpm typecheck && pnpm lint
pnpm test:share   # node --test scripts/test-share.mjs
```

- `pnpm typecheck` — `tsc --noEmit`.
- `pnpm lint` — ESLint (Next config).
- `pnpm test:share` — unit tests over the share-link layer (URL building/parsing,
  safe-ID validation, data parsing/formatting in `lib/share/*`). This is the suite
  that pins the share contract; extend it whenever `lib/share/*` behavior changes.

There is no Playwright/E2E suite in this repo today (recorded as a gap, not a pass).
Browser verification for share/showroom changes is done manually against the dev or
production build — desktop + 390px mobile — since flows involve server metadata and
media fetching that unit tests can't fully cover.

## Build proof

```bash
pnpm build && pnpm start   # http://localhost:4173
```

Share pages require the production server (metadata/OG routes); `pnpm dev` is fine
for iteration, but always smoke the built server for final checks.

## Post-deploy verification (authoritative commands)

The full checklist lives in [share-links.md](share-links.md#verify-after-deploy):
App Links file headers, iOS AASA via Apple's CDN, crawler-style metadata fetch
(`facebookexternalhit` UA), exactly-one-`og:image` count, generated-card
content-type, static fallback, and `adb` app-link verification + intent hand-off test.

Minimum smoke after any deploy touching share/showroom code:

1. `curl -i https://www.kovadml.com/.well-known/assetlinks.json` → `200`, JSON, no redirect.
2. Open one product, one property, and one merchant share link; confirm title/price/
   image metadata and the reviews section (degrades gracefully when reviews fail).
3. Open a merchant subdomain (`<username>.kovadml.com`) → showroom renders, back
   links return to the subdomain, detail pages show correct merchant.
4. Repeat at 390px width; confirm no horizontal overflow and gallery controls usable.
