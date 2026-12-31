"use client";

import { useCallback, useState } from "react";
import styles from "./Showroom.module.css";

export function ListingImage({ src, alt, avatar = false, initials = "K", eager = false }: {
  src: string | null;
  alt: string;
  avatar?: boolean;
  initials?: string;
  eager?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const imageRef = useCallback((image: HTMLImageElement | null) => {
    // Cached images may finish before hydration attaches the load handler.
    if (image?.complete && image.currentSrc) {
      if (image.naturalWidth > 0) setLoadedSrc(src);
      else setFailedSrc(src);
    }
  }, [src]);

  if (src && src !== failedSrc) {
    const ready = loadedSrc === src;
    return (
      <span className={`${styles.imageFrame} ${avatar ? styles.avatarFrame : ""}`} aria-busy={!ready}>
        {!ready ? (
          <>
            <span className={`${styles.imageShimmer} ${styles.skeleton}`} aria-hidden="true" />
            {!avatar ? (
              <span className={styles.mediaLoadingBadge} aria-hidden="true">
                <span className={styles.mediaLoadingSpinner} />
              </span>
            ) : null}
          </>
        ) : null}
        <img
          ref={imageRef}
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          data-ready={ready}
          className={avatar ? styles.avatarImage : styles.listingImage}
          onLoad={() => setLoadedSrc(src)}
          onError={() => setFailedSrc(src)}
        />
      </span>
    );
  }
  if (avatar) return <span className={styles.initials} role="img" aria-label={alt}>{initials}</span>;
  return (
    <div className={styles.imageFallback} role="img" aria-label={`${alt}: no photo available`}>
      <img src="/brand/kova-logo-main.svg" alt="" width="82" height="20" />
      <span>No photo available</span>
    </div>
  );
}
