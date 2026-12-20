"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { trackWebEvent } from "@/lib/analytics";
import { androidIntentUrlFor } from "@/lib/share";
import { Icon } from "./Icons";
import styles from "./Showroom.module.css";

const subscribe = () => () => {};
const getPlatform = () => /Android/i.test(navigator.userAgent);
const getServerPlatform = () => false;

export function AppHandoff({ appUrl, compact = false, merchantId, postId, surface }: {
  appUrl: string;
  compact?: boolean;
  merchantId?: string | null;
  postId?: string | null;
  surface?: string;
}) {
  const android = useSyncExternalStore(subscribe, getPlatform, getServerPlatform);
  const trackHandoff = (target: "android_intent" | "download") => {
    trackWebEvent({
      name: "app_handoff_click",
      merchantId,
      postId,
      metadata: {
        surface: surface ?? (compact ? "post_detail" : "showroom"),
        target,
      },
    });
  };
  return (
    <aside className={compact ? styles.appCompact : styles.appBanner} aria-label="Continue on Kova">
      <div>
        <p className={styles.appTitle}>{compact ? "Continue with this listing on Kova." : "Connect with this merchant on Kova."}</p>
        <p className={styles.appNote}>Chat and payments happen in the app. Launching soon on iOS and Android.</p>
      </div>
      {android ? (
        <a
          href={androidIntentUrlFor(appUrl)}
          className={styles.primaryButton}
          onClick={() => trackHandoff("android_intent")}
        >
          Open on Kova <Icon name="arrow-right" width="17" height="17" />
        </a>
      ) : (
        <Link href="/#download" className={styles.primaryButton} onClick={() => trackHandoff("download")}>
          Get the Kova app <Icon name="arrow-right" width="17" height="17" />
        </Link>
      )}
    </aside>
  );
}
