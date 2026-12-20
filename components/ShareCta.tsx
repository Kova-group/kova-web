"use client";

import { useSyncExternalStore } from "react";

import { Arrow } from "@/components/Nav";
import { StoreBadges } from "@/components/StoreBadges";
import { trackWebEvent } from "@/lib/analytics";
import { androidIntentUrlFor } from "@/lib/share";

type Platform = "android" | "ios" | "other";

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

// Platform only exists in the browser. Reading it through useSyncExternalStore
// keeps the server HTML and the hydrated page in sync.
const subscribeToNothing = () => () => {};
const getServerPlatform = (): Platform => "other";

export function ShareCta({ appUrl, merchantId, postId, surface = "share_detail" }: {
  appUrl: string | null;
  merchantId?: string | null;
  postId?: string | null;
  surface?: string;
}) {
  const platform = useSyncExternalStore(
    subscribeToNothing,
    detectPlatform,
    getServerPlatform,
  );

  const canOpenApp = platform === "android" && appUrl !== null;

  return (
    <aside className="share-detail__download" aria-label="Get the Kova app">
      <div className="share-detail__download-copy">
        <p className="share-detail__download-title">
          Don&apos;t have the app? <span>Download Kova</span>
        </p>
        <p className="share-detail__download-note">
          Launching soon on iOS and Android.
        </p>
      </div>

      <div className="share-detail__download-actions">
        <StoreBadges className="share-detail__stores" label={null} />

        {canOpenApp ? (
          <a
            className="share-detail__open"
            href={androidIntentUrlFor(appUrl)}
            onClick={() => {
              trackWebEvent({
                name: "app_handoff_click",
                merchantId,
                postId,
                metadata: { surface, target: "android_intent" },
              });
            }}
          >
            Already installed? Open on Kova
            <Arrow />
          </a>
        ) : null}
      </div>
    </aside>
  );
}
