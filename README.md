<p align="center">
  <img src="public/brand/kova-logo-main.svg" alt="Kova" width="220">
</p>

<h1 align="center">Kova Web</h1>

<p align="center">
  Public website for Kova — marketing home, share landings with social previews,<br>
  and merchant showrooms on <code>{username}.kovadml.com</code>.
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/user-guide.md">User guide</a> ·
  <a href="docs/share-links.md">Share links</a> ·
  <a href="docs/api-integration.md">API integration</a> ·
  <a href="https://www.kovadml.com/">www.kovadml.com</a>
</p>

---

The Kova website is a landing experience for a student housing and campus marketplace,
and the public front door to live listings: shared links (`/share/...`) resolve
server-side into crawlable landing pages with generated Open Graph previews, and
merchant subdomains (`{username}.kovadml.com`) render the same showroom UI.
Browsing is public; chatting, paying, and following happen in the Kova mobile app
via app handoff. This repo is the **public web frontend** — it is not the internal
admin platform (`admin-platform-manager`) and not the mobile app.

> The older `Kova-group/kova-web` repository is being retired; this repo
> (`kova-for-web`) is the web frontend of record.

## Quick start

### Prerequisites

- Node.js (project uses Next.js 16.5.2 / React 19.3.1) and **pnpm**

### Setup

```bash
pnpm install
cp .env.example .env.local   # optional; defaults target the live public API
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to view the site. Merchant
subdomains work locally as `http://<username>.localhost:3000/` (Chromium resolves
`*.localhost` to loopback; production accepts only `*.kovadml.com`). A Node dev
server is required — this site uses server rendering, per-link metadata, and the
generated-OG route, so it cannot be a pure static export.

## Available Commands

| Command | Purpose |
|---------|---------|
| `pnpm dev` | Start the local development server |
| `pnpm build` | Build the server-rendered site |
| `pnpm start` | Serve the production build at `http://localhost:4173` |
| `pnpm preview` | Alias for `pnpm start` |
| `pnpm typecheck` | Run TypeScript checks |
| `pnpm lint` | Run ESLint |
| `pnpm check` | Run type checking and linting |
| `pnpm test:share` | Share-link unit tests (`scripts/test-share.mjs`) |
| `pnpm og:image` | Regenerate the 1200x630 social preview at `public/og.jpg` |
| `pnpm optimize:images` | Optimize bundled images (`scripts/optimize-images.mjs`) |

## Share links

Share URLs use `https://www.kovadml.com/share/<kind>/<id>` for properties,
products, web-side posts, agents, sellers, showrooms and invites. Each link is
resolved on the server, rendered as a browser landing page, and given
content-aware Open Graph/Twitter metadata plus a 1200x630 generated preview.
When a link cannot resolve, or a post has no usable image, the static
`public/og.jpg` is used instead. The site must run on a server runtime (Vercel
or another Next.js server host), not as a static export.

See [`docs/share-links.md`](docs/share-links.md) for the URL contract, backend
endpoints, media rules, fallbacks and Android App Links verification.

## Documentation

| Document | Contents |
|---|---|
| [docs/README.md](docs/README.md) | Documentation index |
| [docs/setup.md](docs/setup.md) | Local setup, commands, merchant-subdomain local testing |
| [docs/architecture.md](docs/architecture.md) | Rendering model, `lib/share/*`, proxy routing, components |
| [docs/routing-and-pages.md](docs/routing-and-pages.md) | Every route/page and its data source |
| [docs/api-integration.md](docs/api-integration.md) | Backend endpoints consumed, timeouts/retries, media trust rules |
| [docs/environment-configuration.md](docs/environment-configuration.md) | `KOVA_*` env vars + site constants |
| [docs/accessibility.md](docs/accessibility.md) | Verified a11y behaviors + known gaps |
| [docs/testing.md](docs/testing.md) | typecheck/lint/test:share + post-deploy verification |
| [docs/deployment.md](docs/deployment.md) | Vercel/server-runtime deployment, wildcard domains, App Links |
| [docs/user-guide.md](docs/user-guide.md) | Plain-language guide for visitors |
| [docs/share-links.md](docs/share-links.md) | Share-link contract (authoritative deep-dive) |

## Tech Stack

- Next.js 16.5.2 (App Router, server rendering) + React 19.3.1 + TypeScript
- pnpm; fonts via `@fontsource-variable/nunito-sans`
- Motion/3D on the marketing home: GSAP, `@react-three/fiber` + `three`
  (share/showroom surfaces stay lightweight server-rendered pages)
- Styling: global CSS (`app/globals.css`) + CSS modules for showroom
- Backend: public Kova API only (`https://api.kovadml.com/api/v1` default) — no tokens

## Related repositories

| Repository | What it is |
|---|---|
| [Kova-group/kova-backend](https://github.com/Kova-group/kova-backend) | API consumed here (public endpoints only) |
| [Kova-group/admin-platform-manager](https://github.com/Kova-group/admin-platform-manager) | Internal admin portal — separate tool, separate auth |

---

*Developer: Kamsiyochukwu F. Ekwem | Client: Kova | Started: April 2026*
