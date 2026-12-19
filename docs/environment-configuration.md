# Environment configuration (Kova Web)

Only two environment variables exist (`.env.example`). Both are server-side (read in
`lib/share/data.ts` on the server); neither is a secret. Copy `.env.example` to
`.env.local` for local overrides; set the same names in the hosting project for
deployed environments. Restart the dev server / redeploy after changing them.

| Variable | Default | Purpose |
|---|---|---|
| `KOVA_API_BASE_URL` | `https://api.kovadml.com/api/v1` | Public backend base for share-page metadata, landing pages and OG cards. No token is required or sent. Point at a staging API locally by overriding (then restart) |
| `KOVA_MEDIA_HOSTS` | `minio.kovadml.com` | Comma-separated extra HTTPS hostnames the server may fetch post media/avatars from (HEAD checks + OG generation). `minio.kovadml.com` is always allowed regardless |

## Site constants (code, not env)

`lib/site.ts` is the source of truth for public identity values — change them there,
not via env:

| Constant | Value |
|---|---|
| `site.url` / `site.shareOrigin` | `https://www.kovadml.com` (canonical + share host; apex redirects here) |
| `site.androidPackage` | `com.kovamarketplace.app` |
| `site.legalName` | `Kova Digital Market Limited` |
| `site.email` | `admin@kovadml.com` (support/social channel used in FAQ/privacy flows) |
| OG/title/description | `site.title`/`site.description` via `app/layout.tsx` metadata |

Brand assets live in `public/brand/` (`kova-logo-main.svg` is the canonical logo,
byte-identical to the copies used in the backend/admin repos; `kova-logo-square.png`
is the square/PWA-style mark referenced by structured data). `pnpm og:image`
regenerates the static fallback `public/og.jpg` (1200×630).

## What is intentionally NOT configurable here

- App Store / Play URLs, bundle IDs: the marketing site is pre-launch for storefront
  downloads (share CTAs use the share-link `intent://` contract, not invented store
  URLs). iOS bundle binding lives in `public/.well-known/apple-app-site-association`.
- Any credential: this app holds no API keys, tokens, or session secrets by design.
