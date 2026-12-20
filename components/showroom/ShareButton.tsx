"use client";

import { useState } from "react";
import { trackWebEvent } from "@/lib/analytics";
import { Icon } from "./Icons";
import styles from "./Showroom.module.css";

export function ShareButton({ url, title, merchantId, postId, surface = "post_detail" }: {
  url: string;
  title: string;
  merchantId?: string | null;
  postId?: string | null;
  surface?: string;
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
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        trackShare("native");
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied");
        trackShare("clipboard");
      } else {
        setMessage(url);
        trackShare("manual");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setMessage("Could not share. Copy the link from your address bar.");
    }
  }
  return (
    <div className={styles.shareControl}>
      <button type="button" onClick={share} className={styles.textButton}><Icon name="share" width="17" height="17" /> Share</button>
      <span className={styles.shareMessage} role="status">{message}</span>
    </div>
  );
}
