"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Icon } from "./Icons";
import styles from "./Showroom.module.css";
import {
  extractVideoThumbnail,
  getCachedThumbnail,
  observeNearViewport,
  registerVideoPreview,
} from "./videoPreviewManager";

type PreviewProps = {
  videoUrl: string;
  posterUrl?: string | null;
  alt: string;
};

type ThumbnailState =
  | { status: "idle" | "loading" }
  | { status: "ready"; src: string }
  | { status: "cors" | "error" };

export function VideoProductPreview({ videoUrl, posterUrl = null, alt }: PreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [posterFailed, setPosterFailed] = useState(false);
  const [posterLoaded, setPosterLoaded] = useState(false);
  const [thumb, setThumb] = useState<ThumbnailState>({ status: "idle" });
  const [isActive, setIsActive] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [fallbackVideoReady, setFallbackVideoReady] = useState(false);

  const usablePoster = posterUrl && !posterFailed ? posterUrl : null;
  const needsExtraction = !usablePoster;

  const posterRef = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete && img.currentSrc) {
        if (img.naturalWidth > 0) setPosterLoaded(true);
        else setPosterFailed(true);
      }
    },
    [],
  );

  // Lazy Canvas thumbnail generation when there is no uploaded cover image.
  // Reuse any cached snapshot from another showroom page immediately.
  useEffect(() => {
    const container = containerRef.current;
    if (!needsExtraction || !container) return;

    let cancelled = false;
    const cached = getCachedThumbnail(videoUrl);
    if (cached?.status === "ok") {
      const id = window.requestAnimationFrame(() => {
        if (!cancelled) setThumb({ status: "ready", src: cached.dataUrl });
      });
      return () => {
        cancelled = true;
        window.cancelAnimationFrame(id);
      };
    }

    const stopObserving = observeNearViewport(container, () => {
      if (cancelled) return;
      setThumb({ status: "loading" });
      extractVideoThumbnail(videoUrl).then((result) => {
        if (cancelled) return;
        if (result.status === "ok") {
          setThumb({ status: "ready", src: result.dataUrl });
        } else {
          setThumb({ status: result.status });
        }
      });
    });

    return () => {
      cancelled = true;
      stopObserving();
    };
  }, [needsExtraction, videoUrl]);

  // Register with the global single-active-video IntersectionObserver manager.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    return registerVideoPreview(container, (active) => {
      setIsActive(active);
      if (!active) {
        setIsPlaying(false);
        setIsBuffering(false);
        const video = videoRef.current;
        if (video && !video.paused) {
          video.pause();
        }
      }
    });
  }, []);

  // Safely start/pause muted inline playback whenever active status changes.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;

    if (!isActive || videoFailed) {
      if (!video.paused) video.pause();
      return;
    }

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Autoplay may be blocked by browser policy or Low Power Mode; keep thumbnail visible.
        setIsPlaying(false);
      });
    }
  }, [isActive, videoFailed]);

  const activeImageSrc = usablePoster ?? (thumb.status === "ready" ? thumb.src : null);
  const imageReady = usablePoster ? posterLoaded : thumb.status === "ready";
  const showCorsNativeVideo = !activeImageSrc && thumb.status === "cors" && !videoFailed;
  const showShimmer =
    (usablePoster && !posterLoaded) ||
    (!usablePoster && (thumb.status === "idle" || thumb.status === "loading")) ||
    (showCorsNativeVideo && !fallbackVideoReady);
  const showFallback =
    !activeImageSrc &&
    ((thumb.status === "error") || (thumb.status === "cors" && videoFailed));

  // Mount the live <video> lazily: only while active OR when CORS prevents Canvas extraction.
  const shouldMountVideo = !videoFailed && (isActive || showCorsNativeVideo);
  // Keep src stable across active/inactive transitions to avoid re-fetching the media stream.
  const videoSrc = showCorsNativeVideo ? `${videoUrl}#t=0.1` : videoUrl;

  const showVideoBuffering = !showShimmer && !videoFailed && isActive && (!isPlaying || isBuffering);

  return (
    <div ref={containerRef} className={styles.videoPreview} aria-busy={Boolean(showShimmer || showVideoBuffering)}>
      {showShimmer ? (
        <span className={`${styles.imageShimmer} ${styles.skeleton}`} aria-hidden="true" />
      ) : null}
      {showVideoBuffering ? (
        <span className={styles.videoBufferingOverlay} aria-hidden="true" />
      ) : null}
      {showShimmer || showVideoBuffering ? (
        <span className={styles.mediaLoadingBadge} aria-hidden="true">
          <span className={styles.mediaLoadingSpinner} />
        </span>
      ) : null}

      {activeImageSrc ? (
        <img
          ref={usablePoster ? posterRef : undefined}
          src={activeImageSrc}
          alt={alt}
          loading="lazy"
          decoding="async"
          data-ready={imageReady}
          className={styles.videoPreviewMedia}
          onLoad={() => {
            if (usablePoster) setPosterLoaded(true);
          }}
          onError={() => {
            if (usablePoster) setPosterFailed(true);
            else setThumb({ status: "error" });
          }}
        />
      ) : null}

      {shouldMountVideo ? (
        <video
          ref={videoRef}
          src={videoSrc}
          poster={activeImageSrc ?? undefined}
          muted
          playsInline
          loop
          preload={isActive ? "auto" : "metadata"}
          disablePictureInPicture
          aria-hidden={Boolean(activeImageSrc)}
          aria-label={activeImageSrc ? undefined : alt}
          data-playing={isPlaying || (showCorsNativeVideo && fallbackVideoReady)}
          className={`${styles.videoPreviewMedia} ${styles.videoLayer}`}
          onLoadedData={() => {
            setIsBuffering(false);
            if (showCorsNativeVideo) setFallbackVideoReady(true);
          }}
          onCanPlay={() => setIsBuffering(false)}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => {
            setIsBuffering(false);
            setIsPlaying(true);
          }}
          onPause={() => {
            setIsBuffering(false);
            setIsPlaying(false);
          }}
          onError={() => {
            setIsBuffering(false);
            setIsPlaying(false);
            setVideoFailed(true);
          }}
        />
      ) : null}

      {showFallback ? (
        <div className={styles.videoFallback} role="img" aria-label={`${alt}: video preview unavailable`}>
          <span className={styles.videoFallbackIcon} aria-hidden="true">
            <Icon name="play" width="16" height="16" />
          </span>
          <span>Video preview unavailable</span>
        </div>
      ) : null}
    </div>
  );
}
