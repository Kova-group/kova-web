"use client";

import { useState } from "react";
import { trackWebEvent } from "@/lib/analytics";
import { Icon } from "./Icons";
import styles from "./Showroom.module.css";

export function ShareButton({ url, title, text, merchantId, postId, surface = "post_detail", iconOnly = false, ariaLabel }: {
  url: string;
  title: string;
  text?: string;
  merchantId?: string | null;
  postId?: string | null;
  surface?: string;
  iconOnly?: boolean;
  ariaLabel?: string;
}) {
  const [message, setMessage] = useState("");
  const trackShare = (channel: "native" | "clipboard" | "manual") => {
    trackWebEvent({
      name: "share_click",
      merchantId,
      postId,
      metadata: { channel, surface },
    });
  };
  async function share() {
    const sharePayload = text ? `${text}\n${url}` : url;
    try {
      if (navigator.share) {
        await navigator.share(text ? { title, text, url } : { title, url });
        trackShare("native");
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(sharePayload);
        setMessage("Link copied");
        trackShare("clipboard");
      } else {
        setMessage(sharePayload);
        trackShare("manual");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setMessage("Could not share. Copy the link from your address bar.");
    }
  }
  return (
    <div className={styles.shareControl}>
      <button
        type="button"
        onClick={share}
        className={iconOnly ? styles.iconLink : styles.textButton}
        aria-label={ariaLabel ?? (iconOnly ? "Share link" : undefined)}
      >
        <Icon name="share" width={iconOnly ? "21" : "17"} height={iconOnly ? "21" : "17"} />
        {iconOnly ? null : " Share"}
      </button>
      <span className={styles.shareMessage} role="status">{message}</span>
    </div>
  );
}
