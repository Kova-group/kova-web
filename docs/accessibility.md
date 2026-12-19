# Accessibility (Kova Web)

Verified behaviors in the current code, plus honest gaps. This document records a
code-level review (CSS/components inspected) — a full WCAG audit with assistive
technologies was **not** performed as part of this documentation task; treat
"not verified" items as open work, not as passes.

## Verified in code

- **Reduced motion honored:** `app/globals.css` contains multiple
  `@media (prefers-reduced-motion: reduce)` blocks disabling shimmer/motion
  treatments (skeletons included), and entrance animations gated behind
  `no-preference` media queries. Showroom loading placeholders share the same
  shimmer, disabled under reduced motion.
- **Landmarks & structure:** pages use `Nav` / `main` / `Footer` landmarks
  (e.g. `<main id="main">` on account deletion); legal pages expose a table of
  contents (`LegalToc`); headings follow page-level `h1` → section `h2` order on
  marketing/legal pages.
- **Form feedback:** the account-deletion flow marks invalid fields with
  `aria-invalid="true"` styling hooks and keeps instructions adjacent to inputs;
  login-style alerts (where present) use `role="alert"`/`role="status"` patterns
  in sibling Kova apps — verify per-component before claiming parity here.
- **Images/media:** listing/merchant imagery carries descriptive `alt` text sourced
  from backend titles/names where available, with graceful fallbacks (initials
  avatar, `ListingImage`/`ShareImage` error states) instead of broken-image icons.
  Video in galleries uses native controls.
- **Metadata hygiene:** share pages are `noindex, follow` (sharing surfaces, not
  search content); each page declares its own canonical to avoid accidental
  homepage canonicalization (`app/layout.tsx`).

## Known gaps / not verified

- **Contrast:** full WCAG AA contrast measurement across marketing/showroom
  palettes was not run — schedule a measured pass (text on image overlays in the
  hero/showroom headers is the highest-risk area).
- **Keyboard/focus:** focus-visible styling and complete keyboard operability of
  drawers/modals/galleries were not exhaustively audited. `[role="button"]`
  global styles exist in `globals.css`; interactive elements should be real
  `<button>`/`<a>` — audit custom clickable divs before new work ships.
- **Motion components:** GSAP/Three hero motion respects CSS reduced-motion gates
  for CSS-driven animation; verify JS-driven timelines degrade equivalently.
- **Screen-reader pass:** no NVDA/VoiceOver walkthrough has been recorded for
  share/showroom flows. Recommended next step: scripted task pass (open share
  link → navigate gallery → reach app CTA) with results appended here.

## Rules for new work

1. Real buttons/links, visible focus, `alt` on meaningful images, labels on inputs.
2. Never convey state by color alone (badges/ratings pair icon + text).
3. Test with reduced motion enabled at 390px width before shipping animations.
4. Keep `prefers-reduced-motion` handling when touching `globals.css` shimmer/skeleton styles.
