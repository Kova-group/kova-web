"use client";

import { useEffect, useRef, useState } from "react";
import { trackWebEvent } from "@/lib/analytics";
import type { ResolvedPostShare } from "@/lib/share/data";
import {
  CAPTURE_MESSAGE,
  captureListingCard,
  copyCapture,
  supportsFileShare,
  whatsappShareUrl,
  type CapturedListing,
} from "@/lib/share/capture";
import { Icon } from "./Icons";
import styles from "./Capture.module.css";

export function CaptureButton({ post }: { post: ResolvedPostShare }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [capture, setCapture] = useState<CapturedListing | null>(null);
  const [sharing, setSharing] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [message, setMessage] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inProgress = useRef(false);
  const mounted = useRef(true);

  const trackShare = (channel: "native" | "copy" | "whatsapp") => {
    trackWebEvent({
      name: "share_click",
      merchantId: post.merchantId,
      postId: post.id,
      metadata: { channel, surface: "capture" },
    });
  };

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (capture && dialog && !dialog.open) dialog.showModal();
    if (!capture && dialog?.open) dialog.close();
    if (!capture) return;
    const url = capture.url;
    return () => URL.revokeObjectURL(url);
  }, [capture]);

  async function handleCapture() {
    if (inProgress.current) return;
    inProgress.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    setFallback(false);
    try {
      const result = await captureListingCard(post);
      if (mounted.current) setCapture(result);
      else URL.revokeObjectURL(result.url);
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : "Couldn’t capture this listing. Please try again.");
    } finally {
      inProgress.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function handleShare() {
    if (!capture || sharing) return;
    setSharing(true);
    setMessage("");
    try {
      if (supportsFileShare(capture.file)) {
        // The PNG is already ready: call native share inside this user gesture.
        await navigator.share({
          files: [capture.file],
          title: post.title,
          text: `${CAPTURE_MESSAGE}\n${post.canonicalUrl}`,
        });
        trackShare("native");
        return;
      }
      setFallback(true);
      try {
        await copyCapture(capture.blob);
        setMessage("Image copied. Open WhatsApp and paste it into your chat.");
      } catch {
        setMessage("Save the PNG, then attach it in WhatsApp. The link alone cannot attach an image.");
      }
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return;
      setFallback(true);
      setMessage("Sharing wasn’t available. Save the PNG and attach it in WhatsApp instead.");
    } finally {
      if (mounted.current) setSharing(false);
    }
  }

  async function handleCopy() {
    if (!capture) return;
    trackShare("copy");
    try {
      await copyCapture(capture.blob);
      setMessage("Image copied. Paste it into WhatsApp or another chat.");
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Couldn’t copy the image. Save the PNG instead.");
    }
  }

  return (
    <>
      <div className={styles.captureControl}>
        <button type="button" className={styles.captureButton} disabled={busy} aria-busy={busy} onClick={handleCapture}>
          <Icon name="camera" width="17" height="17" />
          <span>
            {busy
              ? "Capturing…"
              : post.postType === "PROPERTY"
                ? "Capture details and send to agent on WhatsApp"
                : "Capture details and send to vendor on WhatsApp"}
          </span>
          <Icon name="arrow-right" width="14" height="14" className={styles.captureArrow} />
        </button>
        {error ? <p className={styles.error} role="alert">{error}</p> : null}
      </div>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="capture-title"
        aria-describedby="capture-description"
        onClose={() => setCapture(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
      >
        <div className={styles.dialogInner}>
          <div className={styles.dialogHeader}>
            <div>
              <h2 id="capture-title">Captured {post.postType === "PRODUCT" ? "Product" : "Property"} Card</h2>
              <p id="capture-description">Your listing, ready to save or share.</p>
            </div>
            <button type="button" className={styles.close} onClick={() => dialogRef.current?.close()} aria-label="Close captured card"><Icon name="close" width="18" height="18" /></button>
          </div>
          {capture ? (
            <>
              <div className={styles.preview}>
                <img src={capture.url} alt={`Captured card for ${post.title}`} width="1080" />
              </div>
              {capture.note ? <p className={styles.note}>{capture.note}</p> : null}
              <div className={styles.actions}>
                <button type="button" className={styles.shareButton} disabled={sharing} onClick={handleShare}>
                  <Icon name="chat" width="18" height="18" />
                  {sharing ? "Preparing to share…" : "Share on WhatsApp"}
                </button>
                <p className={styles.shareHint}>On supported devices, choose WhatsApp in the share sheet.</p>
                <div className={styles.secondaryActions}>
                  <a href={capture.url} download={capture.file.name} className={styles.secondaryButton}><Icon name="download" width="16" height="16" />Download Image</a>
                  <button type="button" className={styles.secondaryButton} onClick={handleCopy}><Icon name="copy" width="16" height="16" />Copy Image</button>
                </div>
                {message ? <p className={styles.message} role="status">{message}</p> : null}
                {fallback ? <a className={styles.whatsappLink} href={whatsappShareUrl(post.canonicalUrl)} target="_blank" rel="noopener noreferrer" onClick={() => trackShare("whatsapp")}>Open WhatsApp <Icon name="arrow-right" width="15" height="15" /></a> : null}
                <button type="button" className={styles.doneButton} onClick={() => dialogRef.current?.close()}>Done</button>
              </div>
            </>
          ) : null}
        </div>
      </dialog>
    </>
  );
}
