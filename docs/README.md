# Kova Web documentation

For the public web frontend (`kova-for-web`: [www.kovadml.com](https://www.kovadml.com/),
share landings, and `{username}.kovadml.com` merchant showrooms). This repo supersedes
the retiring `kova-web` repository — do not link it as the web frontend.

| Document | Audience / contents |
|---|---|
| [setup.md](setup.md) | Developers: prerequisites, install, dev/build, local subdomain testing |
| [architecture.md](architecture.md) | Developers: server-rendering model, `lib/share/*`, `proxy.ts` rewriting, component map |
| [routing-and-pages.md](routing-and-pages.md) | Everyone: every route, what renders, where data comes from |
| [api-integration.md](api-integration.md) | Developers: public backend endpoints used, timeouts/retries, media-host trust |
| [environment-configuration.md](environment-configuration.md) | Operators: `KOVA_API_BASE_URL`, `KOVA_MEDIA_HOSTS`, site constants |
| [accessibility.md](accessibility.md) | QA/developers: verified accessibility behaviors and known gaps |
| [testing.md](testing.md) | QA/developers: `check`, `test:share`, post-deploy verification commands |
| [deployment.md](deployment.md) | Operators: server-runtime hosting (Vercel), wildcard domains, App Links |
| [user-guide.md](user-guide.md) | Normal visitors: browsing listings/showrooms, sharing, opening the app |
| [share-links.md](share-links.md) | **Authoritative deep-dive**: URL contract, OG/metadata rules, fallbacks, App Links verification (pre-existing, kept) |

Backend contract of record: `kova-backend` repo `docs/api/public-and-storefronts.md`
(public DTOs and visibility predicate) and `docs/api/README.md`. Frontend visibility
is never authorization — this site only reads public endpoints; the mobile app owns
authenticated actions (chat, payments, follows) via handoff.
