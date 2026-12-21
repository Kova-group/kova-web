# Kova Web infrastructure checklist

Code works locally today (path-based + `*.localhost` host routing, stub or real
backend). Production subdomains need the following owner-authorized steps —
none of these are claimed done:

## DNS / TLS / hosting

- [ ] Wildcard DNS: `*.kovadml.com` A/CNAME → the frontend host (e.g. Vercel
      project for this repo). Keep `www` on the marketing site, `api` on the
      backend, `minio`/`console.minio` untouched.
- [ ] Wildcard TLS certificate for `*.kovadml.com` at the frontend host
      (Vercel provisions this for custom domains; the backend nginx currently
      has single-host certs only — do not reuse those files for the wildcard).
- [ ] Confirm the frontend platform serves this app on the wildcard domain and
      passes `Host`/`X-Forwarded-Host` through (middleware relies on it).
- [ ] Reserved labels (`www`, `api`, `app`, `admin`, `support`, `minio`, …)
      must never rewrite to storefronts — enforced in `middleware.ts` and
      re-validated authoritatively by the backend policy.

## Backend (prerequisite, separate repo)

- [ ] Apply `prisma/migrations/20261217000000_public_storefronts` in
      `Kova-group/kova-backend` after running
      `npx tsx scripts/report-username-conflicts.ts` against production and
      remediating any collisions with owner-approved handle changes.
- [ ] Deploy the backend branch containing
      `GET /api/v1/public/storefronts/:username…`.

## Mobile app links (verified values only)

Today: custom scheme `kova://product/{postId}` + Android intent with package
`com.kovamarketplace.app` and Play deferred referrer — implemented in
`src/lib/appLinks.ts`. Outstanding, owner-supplied:

- [ ] Google Play listing confirmation for `com.kovamarketplace.app`
      (deferred-referrer handling must also exist in the app for post-install
      routing — unverified).
- [ ] Real iOS App Store URL → `NEXT_PUBLIC_IOS_APP_STORE_URL`
      (the `id6504000001` URL in the old reference frontend is a placeholder
      and is deliberately not used).
- [ ] iOS bundle ID + Team ID, and Android SHA-256 signing fingerprints, to
      create `https://kovadml.com/.well-known/apple-app-site-association` and
      `/.well-known/assetlinks.json`, then set `NEXT_PUBLIC_UNIVERSAL_LINK_BASE`.
- [ ] App-side route registration for product deep links (app repo, out of
      scope for this repo).

Do not claim deferred deep linking works until the Play listing, install
referrer handling, and app route are verified end-to-end on a device.
