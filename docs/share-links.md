# Share links, social previews and Android App Links

Kova share links are ordinary `https://` links that also open the app. They
live on the `www` host, which is registered for both Android App Links (intent
filter) and iOS Universal Links (Associated Domains).

## URL contract

```
https://www.kovadml.com/share/<kind>/<id>
```

| Kind       | Example                                         | Web landing                          | App route                        |
| ---------- | ----------------------------------------------- | ------------------------------------ | -------------------------------- |
| `property` | `https://www.kovadml.com/share/property/019ab…` | Resolved property page               | `/property/:id`                  |
| `product`  | `https://www.kovadml.com/share/product/019ab…`  | Resolved product page                | `/product/:id`                   |
| `post`     | `https://www.kovadml.com/share/post/019ab…`     | Resolved product/property page       | `/product/:id` or `/property/:id`|
| `agent`    | `https://www.kovadml.com/share/agent/019ab…`    | Resolved merchant page               | `/agent/:id`                     |
| `seller`   | `https://www.kovadml.com/share/seller/019ab…`   | Resolved merchant page               | `/seller/:id`                    |
| `showroom` | `https://www.kovadml.com/share/showroom/019ab…` | Resolved merchant page               | `/agent/:id` or `/seller/:id`    |
| `invite`   | `https://www.kovadml.com/share/invite/019ab…`   | Resolved merchant page               | `/agent/:id` or `/seller/:id`    |

`post` is a web-side kind. The Flutter app's canonical set is the four kinds in
`lib/core/utils/share_links.dart`: `property`, `product`, `agent` and `seller`.
The web page looks at the post's actual `type` and hands the CTA to the
matching `/share/product/:id` or `/share/property/:id`. For `showroom` and
`invite`, the server asks the public merchant-posts endpoint for the merchant's
latest post type; if it cannot resolve one, the CTA opens `/explore`.

Use `www.kovadml.com`, **not** the apex `kovadml.com`. Android matches the host
exactly, and the app's intent filter is scoped to `www.kovadml.com`.

## Web architecture

| File                                                    | Purpose                                                                 |
| ------------------------------------------------------- | ----------------------------------------------------------------------- |
| `app/share/[kind]/[id]/page.tsx`                        | Server-rendered share landing and `generateMetadata`                    |
| `app/share/page.tsx`                                    | Static `/share/` fallback for links with no kind/id                     |
| `lib/share/data.ts`                                     | Shared retrieval layer: public API, trusted media, parsing, formatting  |
| `lib/share/metadata.ts`                                 | Builds exactly one OG/Twitter image and the canonical/App Link tags     |
| `lib/share/og.tsx`                                      | 1200×630 `ImageResponse` card and the `public/og.jpg` response          |
| `app/api/og/share/[kind]/[id]/route.tsx`                | Generated OG PNG route                                                  |
| `components/showroom/MerchantShowroom.tsx`              | Public merchant profile and real category shelves                     |
| `app/share/[kind]/[id]/search/page.tsx`                  | Dedicated merchant/category-scoped search                             |
| `app/share/[kind]/[id]/category/[category]/page.tsx`     | Dedicated category grid and pagination                                |
| `proxy.ts`                                             | Host-only routing for merchant subdomains, without backend calls       |
| `app/merchant-site/[username]/[[...path]]/page.tsx`     | Internal subdomain route reusing the same showroom/search/detail UI    |
| `lib/share/subdomains.ts`                              | Trusted-host, DNS-label and subdomain-page validation                  |
| `components/showroom/SearchScreen.tsx`                 | Reference-style search, clear control and 300 ms request debounce      |
| `components/showroom/MerchantListings.tsx`             | Shared listing shelves, search/category grids and pagination           |
| `components/showroom/PostDetail.tsx`                    | Product/property details and contextual return to the showroom         |
| `components/showroom/MediaGallery.tsx`                  | Full photo/video gallery with native video controls and fallbacks      |
| `components/showroom/Showroom.module.css`               | Scoped showroom styles using the existing Kova design tokens           |
| `components/showroom/LoadingSkeletons.tsx`               | Screen-shaped gallery/detail, showroom, and listing-row loading states |
| `lib/share/navigation.ts`                              | Query parsing and validated local merchant return links                |
| `components/ShareDetail.tsx`                            | Unavailable-share fallback                                             |
| `components/ShareCta.tsx`                               | Client-only Android `intent://` hand-off, with a web fallback           |
| `components/ShareImage.tsx`                             | Client-side image-error fallback after the server HEAD check            |
| `lib/share.ts`                                          | URL builder, parser, safe ID validation and Android intent helper       |
| `public/.well-known/assetlinks.json`                    | Android Digital Asset Links file                                        |
| `public/.well-known/apple-app-site-association`         | iOS Universal Links file                                                |
| `app/globals.css`                                       | `share__*` and `share-detail__*` styles                                 |

The site must run on a **server runtime** (Vercel Node functions or any Next.js
server host). The old `output: "export"` build could not produce per-link
metadata or generated OG images, and `vercel.json` no longer rewrites
`/share/*` to a single static page.

```bash
pnpm build
pnpm start        # http://localhost:4173
```

## Environment

Copy `.env.example` to `.env.local` for local work or set the variables in the
hosting project:

| Variable             | Default                              | Purpose                                                    |
| -------------------- | ------------------------------------ | ---------------------------------------------------------- |
| `KOVA_API_BASE_URL`  | `https://api.kovadml.com/api/v1`     | Public API used by pages, metadata and OG generation       |
| `KOVA_MEDIA_HOSTS`   | `minio.kovadml.com`                  | Extra comma-separated HTTPS hosts allowed for media fetches |

No token is required. The backend endpoints below are public; the global JWT
middleware only attaches a viewer when a token happens to be present.

## Backend contract

| Request                                          | Response used                                                                 |
| ------------------------------------------------ | ----------------------------------------------------------------------------- |
| `GET /api/v1/posts/post/:postId`                 | `{ success, data: { id, description, media, category, categoryId, location, type, merchantId, details } }` |
| `GET /api/v1/public/merchants/:merchantId`       | `{ success, data: { firstname, lastname, username, profilePicture, rating, planName, category, postCount, dealsCount, followingCount, followersCount } }` |
| `GET /api/v1/public/merchants?page=1&limit=50&q=:username` | Public username lookup in `data.data`; exact matching is applied by the web layer |
| `GET /api/v1/public/merchants/:merchantId/posts?page=1&limit=1` | Used only for `showroom`/`invite` app-route inference |
| `GET /api/v1/public/merchants/:merchantId/posts?page=1&limit=20&q=…` | Showroom cards in `data.data`, plus `page`, `limit`, `hasNext`, `total` |

Showrooms group the current page by the API's actual category names. Each
category header links to `/share/<kind>/<id>/category/<category>/`. The public
API does not implement category filtering, so the web layer scans the merchant's
list pages (50 posts at a time, up to 50 pages), deduplicates them and returns
20 matching posts plus a lookahead for pagination. Failed, repeated or exhausted
scans show an error rather than an apparently complete but truncated category.

The borderless profile search icon opens `/share/<kind>/<id>/search/`. Search
is merchant-scoped and runs on the server, not against only the loaded page.
Typing is debounced by 300 ms; Enter submits immediately, and clearing a query
preserves any active category. New searches reset pagination. Category search
keeps a validated `category` query parameter and returns to its category page.
Legacy showroom `?q=...` links redirect to the dedicated search route. The
profile keeps the `@username`, with no branded top header, About dropdown,
inline search field or profile share button. Back and category navigation use
the same circular arrow treatment. The existing landing page is unchanged.

Cards link to `/share/product/:id/` or `/share/property/:id/` using the post's
actual `type`, with a local `from` parameter to preserve showroom, category or
search/page context. That return path is accepted only for the post's actual `merchantId`;
external URLs and mismatched merchants are rejected. Card detail links disable
prefetching because the backend records post-click interactions on detail GETs.

The showroom and full gallery are separate from metadata resolution. Card media
is host-validated and lazy-loaded without a server HEAD request for every card.
The gallery keeps all trusted uploaded images/videos; the OG image selection
rules below remain unchanged. `GOLD` and `ELITE` map to the existing gold badge,
`STANDARD` maps to blue, and unknown/basic plans receive no badge.

Chat, payments and follows are not reimplemented as guest web features; public
reviews/rating summaries **are** shown (best-effort enrichment, see below).
The app handoff uses the existing share-link contract. Store links still follow
the website's pre-launch state rather than pretending a download is available.

Public reviews: `lib/share/data.ts` fetches
`GET /api/v1/posts/post/:postId/review?page=1&limit=10` best-effort — the result
is tri-state (`ok` with average/count/reviews, empty, or `error`), and a failed
fetch must never break the listing page (it renders without the reviews section).
Rating summaries (`ratingAvg`/`ratingCount`) come from the post/merchant payloads.

Backend visibility rules for public reads (PUBLISHED + PUBLIC + not deleted,
username normalization/uniqueness, per-merchant slug scoping) are enforced by the
backend and documented in the backend repo's `docs/api/public-and-storefronts.md`;
this frontend does not modify the backend. Known exception to be aware of when
consuming merchant posts: `GET /public/merchants/:merchantId/posts` historically
filtered only on `isDeleted:false` — the storefront endpoints under
`/public/storefronts/*` apply the strict predicate. Prefer storefront endpoints
for new public surfaces.

The shared `/share/[kind]/[id]/loading.tsx` reads the destination `kind` through
`useParams` (loading files receive no props). Products, properties and generic
posts show a gallery/details skeleton; seller/agent/showroom/invite routes show
the merchant identity and category shelves. Nested search and category routes
have their own screen-shaped loading states: a pill search header or category
heading, followed by a responsive result grid. Detail placeholders include
gallery controls, capture details and the app handoff. All placeholders and
pending media share one shimmer treatment, disabled for reduced motion. No
profile avatar placeholder appears on post-detail routes.

`type` is `PRODUCT` or `PROPERTY`. Post media is a `string[]` of public storage
URLs. Mounted prices are integers in **kobo**; `₦` is added only for display,
matching Flutter's `Money.fromKobo`.

The server treats `400`/`422` as an invalid ID, `404`/`410` as a removed
entity, and every other non-2xx, timeout or malformed body as a temporary
failure. API requests and media HEAD checks each have a 5 s timeout. Public
merchant reads retry once after a network failure or 5xx; post detail reads do
not retry automatically because the backend counts them as post clicks.

## Merchant subdomains

`https://freddie.kovadml.com/` renders the **same showroom components and real
merchant data** as the long ID-based share link. This is a rewrite, not a
redirect: the short address stays in the browser. The main `www` and apex
landing pages are unchanged.

| Subdomain path | Screen |
| --- | --- |
| `/` | Merchant profile and category shelves |
| `/search/?q=...` | Merchant search (or `?category=...` for scoped search) |
| `/category/Phones%20%26%20Accessories/` | Category grid |
| `/share/product/:id/` or `/share/property/:id/` | Existing listing detail and capture flow |

Proxy only parses the actual `Host` header and rewrites these page routes to
`/merchant-site/:username/...`; it does not make API calls. The internal route
is blocked when requested directly. APIs, images, fonts, Next assets, legal
pages and `.well-known` files are not rewritten. Infrastructure names such as
`www`, `api`, `minio`, `admin`, `mail` and `staging` are reserved in
`lib/share/subdomains.ts`.

Backend username creation **and renaming** should enforce the same reserved
list and case-insensitive uniqueness (including a database constraint, not
only an application pre-check):

```text
www, api, minio, admin, app, apps, auth, assets, cdn,
static, media, mail, email, smtp, imap, pop, webmail,
support, help, docs, status, dev, staging, preview,
test, localhost, ns1, ns2, ftp, autoconfig, autodiscover
```

The `xn--` prefix is also excluded. Existing duplicate or DNS-incompatible
usernames retain their ID-based share links until the backend resolves them.

Username resolution calls the existing **public merchant search**, then checks
for a single **exact, case-insensitive** username. Partial username and name
matches cannot claim an address. The resolver scans up to 10 search pages of
50 results, fails on incomplete/malformed/repeated pages, and shows an
unavailable message if multiple merchant IDs share a username. It never picks
the first ranked result. Lookup data is not persistently cached, so renames
take effect on subsequent requests; profile data is rechecked against the host.
Use the existing long share link while a duplicate is being resolved.

Only DNS-compatible usernames (1–63 ASCII letters/digits/hyphens, no leading
or trailing hyphen) receive a subdomain. Underscores, spaces, dots and other
characters are **not** silently slugified, since that could map different
usernames to the same address. Those merchants retain their long share links.
Database uniqueness and a dedicated exact-username endpoint can be added by
the backend later; no backend schema or service is changed here.

Search/category links and pagination remain on the short subdomain. Detail
links keep an ID-bound `from` path, which is validated against the post's real
merchant before it becomes a short back link. A listing owned by a different
merchant cannot render under this merchant's subdomain. Detail links do not
prefetch, and metadata/page resolution is render-memoised, so this does not
introduce extra post-click GETs. Share/capture links, canonical tags, generated
OG images and app handoff **still use `www.kovadml.com/share/...`**. Wildcard
app/universal-link registration is not part of this change.

### Local testing

With `pnpm dev`, open `http://freddie.localhost:3000/`. Chromium resolves
`*.localhost` to loopback. Localhost subdomains are disabled in production;
production host routing accepts only `*.kovadml.com`. To test a production
build locally without changing DNS, use a browser host resolver override or:

```bash
curl --resolve freddie.kovadml.com:4173:127.0.0.1 http://freddie.kovadml.com:4173/
```

### Vercel / DNS activation (manual, after code deployment)

1. In the **existing Kova web project**, open **Settings → Domains → Add
   Existing**, add `*.kovadml.com` and assign it to the **Production** environment.
   Serve the domain from this project; **do not redirect** the wildcard to `www`.
   Keep the existing apex/`www` domain configuration.
2. Wildcard TLS needs DNS challenge access. Choose one approach:
   - **Vercel DNS:** copy **all current DNS records** (especially `api`, `minio`,
     email MX, SPF/DKIM/DMARC and verification TXT records) before changing the
     registrar's nameservers to the values Vercel provides. Preserve each
     infrastructure hostname's existing destination.
   - **Keep external DNS:** follow Vercel's current external-DNS wildcard
     instructions. Delegate only `_acme-challenge.kovadml.com` with the two
     NS records `ns1.vercel-dns.com` and `ns2.vercel-dns.com` after setting up
     the zone in the team's Domains/DNS settings. Add the wildcard `*` CNAME
     using the target shown by Vercel. Keep the NS records for certificate
     renewal. Check existing certificate automation first: challenge delegation
     can affect other services using the same DNS challenge name.
3. Keep explicit `api.kovadml.com`, `minio.kovadml.com`, mail and other service
   records intact; they must not be repointed at the web app. A wildcard does
   not require adding a domain for each merchant.
4. Wait for **Valid Configuration** and an active wildcard certificate in
   Vercel, then verify the showroom, search, category, detail/back navigation
   and the unchanged `www` landing page. Also check API, storage and email.

No new environment variables or per-merchant Vercel API calls are needed.
Reference: [Vercel custom and wildcard domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain).

## Media rules

- Only `https` URLs on `minio.kovadml.com` (or an explicitly configured
  `KOVA_MEDIA_HOSTS` entry) are fetched server-side.
- URLs under `/media/video…` or ending in `.mp4`, `.m4v`, `.mov`, `.webm`,
  `.ogv` or `.m3u8` are treated as video and never become `og:image`.
- The first non-video URL in `media` that returns an `image/*` content type to
  a `HEAD` request becomes the page image and the generated OG card image.
- A video-only post keeps its real title, price and details, but uses the
  static fallback for its image. There is no thumbnail field in the API or the
  Flutter models, so inventing one would not be truthful.
- Merchant pages use `profilePicture` only. The merchant API has no cover image
  or description.

## Metadata rules

- `generateMetadata` runs on the server, so crawlers get the tags in the initial
  HTML.
- Exactly one `og:image` and one `twitter:image` are emitted. The builder picks
  one URL before returning metadata; it never appends multiple candidates.
- A resolved entity with a verified image points at
  `/api/og/share/<kind>/<id>/`: a generated **PNG, 1200×630**.
- Every other case — text-only post, missing/broken media, video-only post,
  deleted entity, failed API, invalid kind/id — points at
  `https://www.kovadml.com/og.jpg`: a static **JPEG, 1200×630**.
- If `ImageResponse` fails at request time, the OG route returns `og.jpg` as a
  `200 image/jpeg` response instead of redirecting, so the crawler still gets a
  valid image.
- Share pages are `noindex, follow`; they are for sharing, not search results.
- Canonical, `og:url` and `twitter` URLs use the `www` share origin. Android
  App Link hints (`al:android:package`, `al:android:url`) point at the same
  app-recognised share URL.
- Copy comes from backend fields only. Missing descriptions are not replaced
  with marketing text; metadata falls back to factual fields such as name,
  price, category and location.

## Fallback matrix

| Situation                              | Page                          | Image                     |
| -------------------------------------- | ----------------------------- | ------------------------- |
| Property/product with an image         | Full listing page             | Generated PNG card        |
| Product/property with only video       | Full listing + "Video only"   | `og.jpg`                  |
| Text-only post                         | Full listing                  | `og.jpg`                  |
| Merchant with avatar                   | Merchant page                 | Generated PNG card        |
| Merchant without avatar                | Merchant page + initials      | `og.jpg`                  |
| Deleted / not found                    | "No longer available" page    | `og.jpg`                  |
| API down, timeout, malformed response  | "Could not load" page         | `og.jpg`                  |
| Invalid kind or unsafe id              | "Incomplete link" page        | `og.jpg`                  |

## Android Digital Asset Links

`public/.well-known/assetlinks.json` is served at:

```
https://www.kovadml.com/.well-known/assetlinks.json
```

It must be `200`, `application/json`, and must not redirect. The file contains
the **Play App Signing** SHA-256:

```
AC:E3:5F:E4:98:67:95:04:C0:45:E2:3A:84:98:E8:5A:66:EC:C4:64:9A:A2:BC:74:70:A9:28:2F:03:15:27:6F
```

Google re-signs production downloads with this key, so it is the one that
matters for Play Store installs. The local `~/.android/debug.keystore`
fingerprint is intentionally not listed; add it temporarily if you need App
Links to verify while running a debug build, but do not commit it to the
production file.

Android caches the file. On Android 14 and below, reinstall the app to pick up a
change; on Android 15+ the system re-verifies periodically (up to 7 days).

## iOS Universal Links

`public/.well-known/apple-app-site-association` is served at:

```
https://www.kovadml.com/.well-known/apple-app-site-association
```

Apple requires the exact filename (no `.json` extension), HTTPS and **no
redirect**; it does not require a particular origin content type. Next serves
extensionless files from `public/` as `application/octet-stream`, and a
`vercel.json` header rule does not override that because the framework's static
handler sets the header. This is harmless: Apple's CDN fetches the file, parses
it, and serves its cached copy as `application/json`, reporting
`Apple-Origin-Format: json`.

The file binds `/share/*` to the iOS bundle:

```json
{
  "applinks": {
    "apps": [],
    "details": [
      {
        "appIDs": ["88PZ3XH8W9.com.kovamarketplace.app"],
        "components": [{ "/": "/share/*" }]
      }
    ]
  }
}
```

The app side is the `com.apple.developer.associated-domains` entitlement in
`ios/Runner/Runner.entitlements` (`applinks:www.kovadml.com`), which the
`Kova App Store` provisioning profile already permits. The Dart router needs
no change: `appRedirect` and `ShareLinks.resolve` map the share URL onto the
same `/property/:id`, `/product/:id`, `/agent/:id` and `/seller/:id` routes
used by Android.

Apple fetches the file through its own CDN and caches it, so a freshly
installed build may take a short while to honour links after a change.

## Verify after deploy

```bash
# App Links
curl -i https://www.kovadml.com/.well-known/assetlinks.json
# 200, application/json, no Location header

# Universal Links (iOS)
curl -i https://www.kovadml.com/.well-known/apple-app-site-association
# 200, no Location header

# What Apple's CDN serves to devices (iOS 14+ reads this copy, not the origin)
curl -s https://app-site-association.cdn-apple.com/a/v1/www.kovadml.com
# Expect Apple-Origin-Format: json and the same appIDs on a 200

# Crawler-style metadata (not a browser-only check)
curl -sL -A "facebookexternalhit/1.1" \
  https://www.kovadml.com/share/product/019eee7c-1a65-72cb-abd5-36643c38c2b8/ \
  | grep -E 'og:(title|description|image|url)|twitter:image|canonical'

# Exactly one og:image
curl -sL -A "facebookexternalhit/1.1" \
  https://www.kovadml.com/share/product/019eee7c-1a65-72cb-abd5-36643c38c2b8/ \
  | grep -c 'property="og:image"'

# Generated card dimensions and type
curl -sI https://www.kovadml.com/api/og/share/product/019eee7c-1a65-72cb-abd5-36643c38c2b8/ \
  | grep -i content-type

# Static fallback
curl -sI https://www.kovadml.com/og.jpg | grep -i content-type

adb shell pm verify-app-links --re-verify com.kovamarketplace.app
adb shell pm get-app-links com.kovamarketplace.app
# www.kovadml.com: verified
```

To test the hand-off directly:

```bash
adb shell am start -a android.intent.action.VIEW \
  -c android.intent.category.BROWSABLE \
  -d "https://www.kovadml.com/share/property/01a18151-4901-70a9-88d2-b477e4170168"
```

> While the app is not on Play yet, a sideloaded debug build may need
> **Settings → Apps → Kova → Open by default → Add link** before Chrome hands
> the link over.

## Flutter side

`../kova-mobile-app/lib/core/utils/share_links.dart` already mirrors this
contract for the four app-supported kinds and falls back to `/explore` for
anything else. The web-only `post` kind is deliberately not added there: the
website maps it to a product or property link before the CTA runs.

The app's existing `/share/*` deep-link handling is unchanged. iOS Universal
Links use the same contract through the Associated Domains entitlement and the
`apple-app-site-association` file described above.
