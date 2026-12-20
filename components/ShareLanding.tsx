"use client";

import { useSyncExternalStore } from "react";

import { AppScreen } from "@/components/AppScreens";
import { Arrow } from "@/components/Nav";
import { StoreBadges } from "@/components/StoreBadges";
import { trackWebEvent } from "@/lib/analytics";
import { androidIntentUrl, parseSharePath } from "@/lib/share";

type Platform = "android" | "ios" | "other";

const screenByKind = {
  property: "explore",
  product: "market",
  post: "market",
  agent: "trust",
  seller: "trust",
  showroom: "trust",
  invite: "trust",
} as const;

function detectPlatform(): Platform {
  const { userAgent, maxTouchPoints, platform } = navigator;

  if (/Android/i.test(userAgent)) return "android";
  if (
    /iPad|iPhone|iPod/i.test(userAgent) ||
    (platform === "MacIntel" && maxTouchPoints > 1)
  ) {
    return "ios";
  }

  return "other";
}

// The share target and platform only exist in the browser. Reading them through
// useSyncExternalStore keeps the static HTML and the hydrated page in sync
// without setting state inside an effect.
const subscribeToLocation = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
};
const getPathname = () => window.location.pathname;
const getServerPathname = () => "";
const subscribeToNothing = () => () => {};
const getServerPlatform = (): Platform => "other";

export function ShareLanding() {
  const pathname = useSyncExternalStore(
    subscribeToLocation,
    getPathname,
    getServerPathname,
  );
  const platform = useSyncExternalStore(
    subscribeToNothing,
    detectPlatform,
    getServerPlatform,
  );

  const target = parseSharePath(pathname);
  const isAndroid = target !== null && platform === "android";

  const title = isAndroid
    ? `Open this ${target.label.toLowerCase()} in the Kova app.`
    : "Don't have the app? Download Kova";

  const lede = isAndroid
    ? "The app opens the exact page that was shared, with its photos, price and details."
    : "Launching soon on iOS and Android.";

  return (
    <section className="share" aria-labelledby="share-title">
      <div className="container share__grid">
        <div className="share__copy">
          <h1 className="display share__title" id="share-title">
            {title}
          </h1>

          <p className="share__lede">{lede}</p>

          <div className="share__actions">
            {isAndroid && target ? (
              <a
                className="btn btn--brand"
                href={androidIntentUrl(target)}
                onClick={() => {
                  const isPostKind = target.kind === "product" || target.kind === "property" || target.kind === "post";
                  trackWebEvent({
                    name: "app_handoff_click",
                    postId: isPostKind ? target.id : undefined,
                    merchantId: isPostKind ? undefined : target.id,
                    metadata: { surface: "share_landing", target: "android_intent" },
                  });
                }}
              >
                Open in the Kova app
                <Arrow />
              </a>
            ) : (
              <StoreBadges className="share__stores" label={null} />
            )}
          </div>
        </div>

        <div className="share__stage" aria-hidden="true">
          <AppScreen name={target ? screenByKind[target.kind] : "explore"} />
        </div>
      </div>
    </section>
  );
}
