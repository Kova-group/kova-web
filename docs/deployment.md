# Deployment (Kova Web)

## Runtime requirement

This site **must run on a server runtime** (Vercel Node functions or any Next.js
server host). Per-link `generateMetadata`, the `/api/og/share/*` ImageResponse
route, and server-side backend fetches cannot work in a static export — the old
`output: "export"` model was removed for exactly this reason (see
[share-links.md](share-links.md#web-architecture)).

`vercel.json` sets only `trailingSlash: true`. There are no redirect/rewrite rules
for `/share/*` anymore; routing is the App Router + `proxy.ts` subdomain rewrites.

## Build & env (hosting project)

```bash
pnpm install
pnpm build        # with KOVA_API_BASE_URL / KOVA_MEDIA_HOSTS set in the host env
pnpm start        # serves on :4173 locally
```

- Set env in the hosting project (Vercel project settings or server env file):
  `KOVA_API_BASE_URL` (default live API), `KOVA_MEDIA_HOSTS` (extra trusted media
  hosts). See [environment-configuration.md](environment-configuration.md).
- Node/pnpm versions follow the lockfile (`pnpm-lock.yaml`); Vercel auto-detects
  Next.js. No build-time secrets exist in this app.

## Domains & wildcard merchant subdomains (manual infra steps)

Code supports `{username}.kovadml.com` via `proxy.ts`, but DNS/TLS activation is a
one-time manual step (full procedure in
[share-links.md](share-links.md#vercel--dns-activation-manual-after-code-deployment)):

1. Add `*.kovadml.com` to the existing Kova web Vercel project (Production env),
   assigned to **this** project — do **not** redirect the wildcard to `www`.
2. Wildcard TLS needs DNS challenge access (Vercel DNS transfer preserving all
   existing records — `api`, `minio`, MX/SPF/DKIM/DMARC — or external-DNS delegation
   of `_acme-challenge.kovadml.com`). Keep explicit service hostnames untouched.
3. Verify: showroom/search/category/detail on a subdomain, unchanged `www`
   landing, healthy API/storage/email; wait for Valid Configuration + active
   wildcard cert.

Merchant subdomains need no per-merchant dashboard/Vercel configuration and no new
env vars. Usernames that aren't DNS-compatible keep their long share links.

## App Links files

- `public/.well-known/assetlinks.json` — Play signing SHA-256, served as
  `200 application/json` with **no redirect** (Android requirement).
- `public/.well-known/apple-app-site-association` — exact filename, HTTPS, no
  redirect; binds `/share/*` to bundle `88PZ3XH8W9.com.kovamarketplace.app`.
  Content-type quirks and CDN caching are documented in share-links.md — verify via
  `app-site-association.cdn-apple.com` after changes, not just the origin.

## Rollback

Redeploy the previous build (Vercel instant rollback or previous artifact).
Watch-outs: `.well-known` file changes are cached aggressively by Google/Apple —
after a rollback touching them, re-verify with the commands in
[share-links.md](share-links.md#verify-after-deploy) and allow for CDN propagation.
