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

export type AccountRole = "agent" | "vendor";

function getHandoffCopy(accountRole: AccountRole | undefined, compact: boolean): { title: string; label: string } {
  if (accountRole === "agent") {
    return {
      title: compact ? "Continue with this listing on Kova." : "Connect with this agent on Kova.",
      label: "Chat with Agent or Make Payment on Kova",
    };
  }
  return {
    title: compact
      ? "Chat with this vendor or make payment for this product on the Kova Market app."
      : "Connect with this vendor on the Kova Market app.",
    label: "Open or Get Kova App",
  };
}

export function AppHandoff({ appUrl, compact = false, merchantId, postId, surface, accountRole }: {
  appUrl: string;
  compact?: boolean;
  merchantId?: string | null;
  postId?: string | null;
  surface?: string;
  accountRole?: AccountRole;
}) {
  const android = useSyncExternalStore(subscribe, getPlatform, getServerPlatform);
  const { title, label } = getHandoffCopy(accountRole, compact);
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
      <div className={styles.appCopy}>
        <p className={styles.appTitle}>{title}</p>
      </div>
      {android ? (
        <a
          href={androidIntentUrlFor(appUrl)}
          className={`${styles.primaryButton} ${styles.handoffButton}`}
          onClick={() => trackHandoff("android_intent")}
        >
          <span>{label}</span>
          <Icon name="arrow-right" width="17" height="17" />
        </a>
      ) : (
        <Link
          href="/#download"
          className={`${styles.primaryButton} ${styles.handoffButton}`}
          onClick={() => trackHandoff("download")}
        >
          <span>{label}</span>
          <Icon name="arrow-right" width="17" height="17" />
        </Link>
      )}
    </aside>
  );
}
