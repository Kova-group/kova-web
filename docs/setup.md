# Setup (Kova Web)

## Prerequisites

- Node.js + **pnpm** (lockfile `pnpm-lock.yaml`). The site needs a **server runtime**
  (Next dev/production server, Vercel Node functions, …) — it does not support pure
  static export because share metadata and OG images are generated per link.
- Network access to the public API (`KOVA_API_BASE_URL`, default
  `https://api.kovadml.com/api/v1`) for real data. No tokens or credentials are needed.

## Install & run

```bash
pnpm install
cp .env.example .env.local   # optional overrides; defaults work out of the box
pnpm dev                     # http://localhost:3000
```

Expected: marketing home at `/`. Share/showroom pages resolve live backend data;
with the API unreachable they render their "Could not load" fallbacks (by design —
see [routing-and-pages.md](routing-and-pages.md)).

## Production build (local proof)

```bash
pnpm build
pnpm start        # http://localhost:4173
```

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` (`-p 4173`) | Dev, build, production serve |
| `pnpm typecheck`, `pnpm lint`, `pnpm check` | Static gates (`check` = both) |
| `pnpm test:share` | `node --test scripts/test-share.mjs` — share URL/data unit tests |
| `pnpm og:image` | Regenerate static `public/og.jpg` (1200×630) |
| `pnpm optimize:images` | Optimize bundled images in place |

## Merchant subdomains locally

- Dev: open `http://<username>.localhost:3000/` — Chromium resolves `*.localhost`
  to loopback; `proxy.ts` rewrites the host to the internal merchant-site route.
  Exact-username merchants only (see [share-links.md](share-links.md#merchant-subdomains)).
- Production build without DNS: `curl --resolve <username>.kovadml.com:4173:127.0.0.1 http://<username>.kovadml.com:4173/`
  or a browser host-resolver override. Production host routing accepts only
  `*.kovadml.com` (localhost subdomains are disabled there).
- Reserved infrastructure names (`www`, `api`, `minio`, `admin`, `mail`, `staging`, …)
  never resolve to merchants — full list in `lib/share/subdomains.ts`.

## Environment

Copy `.env.example` → `.env.local` for local overrides. Only two variables exist —
see [environment-configuration.md](environment-configuration.md). Changing them
requires a server restart (dev) / redeploy (production).
