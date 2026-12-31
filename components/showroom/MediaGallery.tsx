"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { ListingMedia } from "@/lib/share/data";
import { Icon } from "./Icons";
import styles from "./Showroom.module.css";
import { extractVideoThumbnail, getCachedThumbnail } from "./videoPreviewManager";

function VideoGalleryThumb({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const cached = getCachedThumbnail(url);
    if (cached?.status === "ok") {
      const id = window.requestAnimationFrame(() => {
        if (!cancelled) setSrc(cached.dataUrl);
      });
      return () => {
        cancelled = true;
        window.cancelAnimationFrame(id);
      };
    }
    extractVideoThumbnail(url).then((result) => {
      if (!cancelled && result.status === "ok") {
        setSrc(result.dataUrl);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <span className={styles.thumbnailVideo}>
      {!src ? <span className={`${styles.imageShimmer} ${styles.skeleton}`} aria-hidden="true" /> : null}
      {src ? <img src={src} alt="" loading="lazy" /> : null}
      <span className={styles.thumbnailPlayOverlay} aria-hidden="true">
        <Icon name="play" width="16" height="16" />
      </span>
    </span>
  );
}

export function MediaGallery({ media, title }: { media: ListingMedia[]; title: string }) {
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const [loaded, setLoaded] = useState<string[]>([]);
  const [dimensions, setDimensions] = useState<Record<string, { width: number; height: number }>>({});
  const [videoPosters, setVideoPosters] = useState<Record<string, string>>({});
  const [videoBuffering, setVideoBuffering] = useState(false);
  const [lightboxBuffering, setLightboxBuffering] = useState(false);
  const [lightboxImageLoaded, setLightboxImageLoaded] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const expandButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const inlineVideoRef = useRef<HTMLVideoElement | null>(null);
  const lightboxStartTimeRef = useRef(0);
  const selected = media[active];
  const unavailable = !selected || failed.includes(selected.url);
  const pending = !unavailable && !loaded.includes(selected.url);
  const size = selected ? dimensions[selected.url] : undefined;
  const cachedPoster = selected?.type === "video" ? videoPosters[selected.url] : undefined;
  const markFailed = useCallback((url: string) => {
    setFailed((items) => items.includes(url) ? items : [...items, url]);
  }, []);
  const markLoaded = useCallback((url: string, width: number, height: number) => {
    setLoaded((items) => items.includes(url) ? items : [...items, url]);
    if (width > 0 && height > 0) {
      setDimensions((items) => items[url]?.width === width && items[url]?.height === height
        ? items
        : { ...items, [url]: { width, height } });
    }
  }, []);
  const imageRef = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth > 0) {
      markLoaded(image.src, image.naturalWidth, image.naturalHeight);
    }
  }, [markLoaded]);
  const videoRef = useCallback((video: HTMLVideoElement | null) => {
    inlineVideoRef.current = video;
    // Cached or pre-hydration videos can reach readyState >= 1 before React attaches event handlers.
    if (video && selected?.type === "video" && video.readyState >= 1) {
      markLoaded(selected.url, video.videoWidth, video.videoHeight);
    }
  }, [markLoaded, selected]);
  const lightboxVideoRef = useCallback((video: HTMLVideoElement | null) => {
    if (!video) return;
    const startTime = lightboxStartTimeRef.current;
    if (startTime > 0 && Math.abs(video.currentTime - startTime) > 0.5) {
      const seek = () => {
        try {
          video.currentTime = startTime;
        } catch {
          // Ignore seek errors on streams without random access.
        }
      };
      if (video.readyState >= 1) seek();
      else video.addEventListener("loadedmetadata", seek, { once: true });
    }
  }, []);

  // Reuse any thumbnail already extracted on the profile page so the video never flashes blank.
  useEffect(() => {
    if (selected?.type !== "video") return;
    const url = selected.url;
    const cached = getCachedThumbnail(url);
    if (cached?.status === "ok") {
      const id = window.requestAnimationFrame(() => {
        setVideoPosters((items) => (items[url] === cached.dataUrl ? items : { ...items, [url]: cached.dataUrl }));
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [selected]);

  // Safety check in case a video finishes loading metadata between render and effect commit.
  useEffect(() => {
    if (selected?.type !== "video") return;
    const video = inlineVideoRef.current;
    if (video && video.readyState >= 1) {
      const id = window.requestAnimationFrame(() => {
        markLoaded(selected.url, video.videoWidth, video.videoHeight);
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [markLoaded, selected]);

  const move = useCallback((direction: number) => {
    lightboxStartTimeRef.current = 0;
    setVideoBuffering(false);
    setLightboxBuffering(false);
    setActive((index) => (index + direction + media.length) % media.length);
  }, [media.length]);

  const closeExpanded = useCallback(() => {
    setExpanded(false);
    expandButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeExpanded();
      } else if (media.length > 1 && event.key === "ArrowLeft") {
        event.preventDefault();
        move(-1);
      } else if (media.length > 1 && event.key === "ArrowRight") {
        event.preventDefault();
        move(1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeExpanded, expanded, media.length, move]);

  return (
    <section className={styles.gallery} aria-label="Listing photos and videos">
      <div
        className={styles.mediaStage}
        aria-busy={pending || videoBuffering}
        data-fitted={Boolean(size) && !unavailable}
        style={size ? { "--media-aspect": size.width / size.height } as CSSProperties : undefined}
      >
        {pending && !(selected?.type === "video" && cachedPoster) ? (
          <div className={`${styles.imageShimmer} ${styles.skeleton} ${styles.videoShimmerOverlay}`} aria-hidden="true" />
        ) : null}
        {selected?.type === "video" && videoBuffering && !pending && !unavailable ? (
          <div className={styles.videoBufferingOverlay} aria-hidden="true" />
        ) : null}
        {(pending && !(selected?.type === "video" && cachedPoster)) || (selected?.type === "video" && videoBuffering && !unavailable) ? (
          <div className={styles.mediaLoadingBadge} aria-hidden="true">
            <span className={styles.mediaLoadingSpinner} />
          </div>
        ) : null}
        {unavailable ? (
          <div className={styles.galleryFallback} role="img" aria-label={`${title}: media unavailable`}>
            <img src="/brand/kova-logo-main.svg" alt="" width="115" height="28" />
            <span>{selected ? "This media couldn’t be loaded." : "No media available"}</span>
            {selected ? <button type="button" className={styles.textButton} onClick={() => setFailed((items) => items.filter((url) => url !== selected.url))}>Try again</button> : null}
          </div>
        ) : selected.type === "video" ? (
          <>
            <video
              data-capture-media
              ref={videoRef}
              key={selected.url}
              crossOrigin="anonymous"
              src={selected.url}
              poster={cachedPoster}
              controls
              controlsList="nofullscreen"
              playsInline
              preload="auto"
              data-ready={!pending || Boolean(cachedPoster)}
              className={styles.heroMedia}
              aria-label={`${title}, video ${active + 1}`}
              onLoadStart={() => setVideoBuffering(false)}
              onLoadedMetadata={(event) => markLoaded(selected.url, event.currentTarget.videoWidth, event.currentTarget.videoHeight)}
              onLoadedData={(event) => {
                setVideoBuffering(false);
                markLoaded(selected.url, event.currentTarget.videoWidth, event.currentTarget.videoHeight);
              }}
              onCanPlay={(event) => {
                setVideoBuffering(false);
                markLoaded(selected.url, event.currentTarget.videoWidth, event.currentTarget.videoHeight);
              }}
              onWaiting={() => setVideoBuffering(true)}
              onPlay={(event) => markLoaded(selected.url, event.currentTarget.videoWidth, event.currentTarget.videoHeight)}
              onPlaying={(event) => {
                setVideoBuffering(false);
                markLoaded(selected.url, event.currentTarget.videoWidth, event.currentTarget.videoHeight);
              }}
              onPause={() => setVideoBuffering(false)}
              onError={() => {
                setVideoBuffering(false);
                markFailed(selected.url);
              }}
            />
            <button
              ref={expandButtonRef}
              type="button"
              className={styles.videoExpandButton}
              onClick={() => {
                const video = inlineVideoRef.current;
                lightboxStartTimeRef.current = video && Number.isFinite(video.currentTime) ? video.currentTime : 0;
                video?.pause();
                setLightboxBuffering(true);
                setExpanded(true);
              }}
              aria-label={`Expand video ${active + 1} of ${media.length} to full screen: ${title}`}
            >
              <Icon name="expand" width="16" height="16" />
              <span>Expand</span>
            </button>
          </>
        ) : (
          <button
            ref={expandButtonRef}
            type="button"
            className={styles.mediaExpandButton}
            onClick={() => setExpanded(true)}
            aria-label={`View full screen photo ${active + 1} of ${media.length}: ${title}`}
          >
            <img data-capture-media ref={imageRef} key={selected.url} src={selected.url} alt={`${title}, photo ${active + 1}`} data-ready={!pending} className={styles.heroMedia} decoding="async" fetchPriority="high" onLoad={(event) => markLoaded(selected.url, event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)} onError={() => markFailed(selected.url)} />
          </button>
        )}
      </div>
      {media.length > 1 ? (
        <>
          <div className={styles.galleryNavigation}>
            <button type="button" className={styles.roundButton} onClick={() => move(-1)} aria-label="Previous media"><Icon name="chevron-left" width="16" height="16" /></button>
            <p aria-live="polite">{active + 1} <span>/ {media.length}</span></p>
            <button type="button" className={styles.roundButton} onClick={() => move(1)} aria-label="Next media"><Icon name="chevron-right" width="16" height="16" /></button>
          </div>
          <div className={styles.thumbnails} aria-label="Choose media">
            {media.map((item, index) => <button key={item.url} type="button" onClick={() => setActive(index)} className={`${styles.thumbnail} ${active === index ? styles.thumbnailActive : ""}`} aria-label={`View ${item.type === "video" ? "video" : "photo"} ${index + 1}`} aria-pressed={active === index}>
              {item.type === "video" ? <VideoGalleryThumb url={item.url} /> : failed.includes(item.url) ? <span>{index + 1}</span> : <img src={item.url} alt="" loading="lazy" onError={() => markFailed(item.url)} />}
            </button>)}
          </div>
        </>
      ) : null}

      {expanded && selected ? createPortal(
        <div
          className={styles.lightbox}
          role="dialog"
          aria-modal="true"
          aria-label={`Full screen view of ${title}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeExpanded();
          }}
        >
          <button
            ref={closeButtonRef}
            type="button"
            className={styles.lightboxClose}
            onClick={closeExpanded}
            aria-label="Close full screen view"
          >
            <Icon name="close" width="22" height="22" />
          </button>

          {media.length > 1 ? (
            <button
              type="button"
              className={`${styles.lightboxNav} ${styles.lightboxPrev}`}
              onClick={() => move(-1)}
              aria-label="Previous media"
            >
              <Icon name="chevron-left" width="24" height="24" />
            </button>
          ) : null}

          <div
            className={styles.lightboxStage}
            onClick={(event) => {
              if (event.target === event.currentTarget) closeExpanded();
            }}
          >
            {unavailable ? (
              <div className={styles.lightboxFallback} role="img" aria-label={`${title}: media unavailable`}>
                <span>This media couldn’t be loaded.</span>
              </div>
            ) : selected.type === "video" ? (
              <>
                {lightboxBuffering ? (
                  <>
                    <div className={styles.lightboxShimmer} aria-hidden="true" />
                    <div className={styles.mediaLoadingBadge} aria-hidden="true">
                      <span className={styles.mediaLoadingSpinner} />
                    </div>
                  </>
                ) : null}
                <video
                  ref={lightboxVideoRef}
                  key={selected.url}
                  crossOrigin="anonymous"
                  src={selected.url}
                  poster={cachedPoster}
                  controls
                  controlsList="nofullscreen"
                  playsInline
                  autoPlay
                  preload="auto"
                  className={styles.lightboxMedia}
                  aria-label={`${title}, video ${active + 1}`}
                  onLoadedData={() => setLightboxBuffering(false)}
                  onCanPlay={() => setLightboxBuffering(false)}
                  onPlaying={() => setLightboxBuffering(false)}
                  onWaiting={() => setLightboxBuffering(true)}
                  onPause={() => setLightboxBuffering(false)}
                  onError={() => {
                    setLightboxBuffering(false);
                    markFailed(selected.url);
                  }}
                />
              </>
            ) : (
              <>
                {lightboxImageLoaded !== selected.url ? (
                  <div className={styles.mediaLoadingBadge} aria-hidden="true">
                    <span className={styles.mediaLoadingSpinner} />
                  </div>
                ) : null}
                <img
                  key={selected.url}
                  src={selected.url}
                  alt={`${title}, photo ${active + 1}`}
                  className={styles.lightboxMedia}
                  decoding="async"
                  onLoad={() => setLightboxImageLoaded(selected.url)}
                  onError={() => markFailed(selected.url)}
                />
              </>
            )}
          </div>

          {media.length > 1 ? (
            <>
              <button
                type="button"
                className={`${styles.lightboxNav} ${styles.lightboxNext}`}
                onClick={() => move(1)}
                aria-label="Next media"
              >
                <Icon name="chevron-right" width="24" height="24" />
              </button>
              <p className={styles.lightboxCounter} aria-live="polite">
                {active + 1} / {media.length}
              </p>
            </>
          ) : null}
        </div>,
        document.body,
      ) : null}
    </section>
  );
}
