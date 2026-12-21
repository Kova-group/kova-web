"use client";

import React, { useState, useEffect, useRef } from "react";
import { Play } from "lucide-react";
import type { Product } from "@/lib/types";

interface AdaptiveMediaShowcaseProps {
  product: Product;
  displayTitle: string;
}

interface MediaDims {
  width: number;
  height: number;
}

export function AdaptiveMediaShowcase({
  product,
  displayTitle,
}: AdaptiveMediaShowcaseProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [heroImgLoaded, setHeroImgLoaded] = useState(false);
  const [mediaDims, setMediaDims] = useState<MediaDims | null>(null);

  const hasVideo = Boolean(product.isVideo && product.videoUrl);
  const posterSrc = product.images[0] || "/listings/flat-exterior.jpg";

  useEffect(() => {
    setVideoPlaying(false);
    setMediaDims(null);

    if (
      imgRef.current &&
      imgRef.current.complete &&
      imgRef.current.naturalWidth > 0
    ) {
      setHeroImgLoaded(true);
      if (!hasVideo) {
        setMediaDims({
          width: imgRef.current.naturalWidth,
          height: imgRef.current.naturalHeight,
        });
      }
    } else {
      setHeroImgLoaded(false);
    }
  }, [product.id, hasVideo]);

  // Automatically probe the uploaded video's real intrinsic dimensions so the
  // page adapts immediately to portrait vs landscape without manual selection.
  useEffect(() => {
    if (!hasVideo || !product.videoUrl) return;
    let active = true;
    const probe = document.createElement("video");
    probe.preload = "metadata";
    probe.muted = true;
    probe.playsInline = true;
    probe.src = product.videoUrl;

    const onMeta = () => {
      if (!active) return;
      if (probe.videoWidth > 0 && probe.videoHeight > 0) {
        setMediaDims({
          width: probe.videoWidth,
          height: probe.videoHeight,
        });
      }
    };

    probe.addEventListener("loadedmetadata", onMeta);
    probe.load();

    return () => {
      active = false;
      probe.removeEventListener("loadedmetadata", onMeta);
      probe.removeAttribute("src");
      probe.load();
    };
  }, [hasVideo, product.videoUrl]);

  const detectedOrientation: "portrait" | "landscape" = mediaDims
    ? mediaDims.height > mediaDims.width
      ? "portrait"
      : "landscape"
    : product.videoOrientation === "portrait"
    ? "portrait"
    : "landscape";

  const isPortrait = hasVideo
    ? detectedOrientation === "portrait"
    : Boolean(mediaDims && mediaDims.height > mediaDims.width * 1.08);

  const clampedAspectRatio = (() => {
    if (mediaDims && mediaDims.width > 0 && mediaDims.height > 0) {
      const ratio = mediaDims.width / mediaDims.height;
      // Keep extreme ratios graceful while honoring true portrait & landscape dimensions
      const bounded = Math.min(Math.max(ratio, 9 / 16), 16 / 9);
      return `${bounded.toFixed(4)} / 1`;
    }
    if (hasVideo) {
      return isPortrait ? "9 / 16" : "16 / 9";
    }
    return "1 / 1.04";
  })();

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    setHeroImgLoaded(true);
    const el = e.currentTarget;
    if (!hasVideo && el.naturalWidth > 0 && el.naturalHeight > 0) {
      setMediaDims({ width: el.naturalWidth, height: el.naturalHeight });
    }
  };

  const handleVideoMetadata = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const el = e.currentTarget;
    if (el.videoWidth > 0 && el.videoHeight > 0) {
      setMediaDims({ width: el.videoWidth, height: el.videoHeight });
    }
  };

  if (hasVideo && product.videoUrl) {
    return (
      <div className="ref-detail-media-col">
        <div
          className={`ref-detail-stage ${
            isPortrait
              ? "ref-detail-stage--portrait"
              : "ref-detail-stage--landscape"
          }`}
          data-media-orientation={detectedOrientation}
        >
          <div
            className={`ref-detail-hero ${
              isPortrait
                ? "ref-detail-hero--portrait"
                : "ref-detail-hero--landscape"
            } ${!videoPlaying && !heroImgLoaded ? "shimmer" : ""}`}
            style={{ aspectRatio: clampedAspectRatio }}
          >
            {videoPlaying ? (
              <video
                src={product.videoUrl}
                poster={posterSrc}
                controls
                autoPlay
                playsInline
                preload="metadata"
                onLoadedMetadata={handleVideoMetadata}
                className="kova-video-element"
                aria-label={`${displayTitle} video`}
              />
            ) : (
              <button
                type="button"
                className="kova-detail-video-trigger"
                onClick={() => setVideoPlaying(true)}
                aria-label={`Play ${displayTitle} video`}
              >
                <img
                  ref={imgRef}
                  src={posterSrc}
                  alt={displayTitle}
                  decoding="async"
                  onLoad={handleImageLoad}
                  onError={() => setHeroImgLoaded(true)}
                  className={
                    heroImgLoaded ? "kova-img-ready" : "kova-img-loading"
                  }
                />
                <span className="kova-detail-video-scrim" aria-hidden="true" />
                <span className="kova-detail-video-play" aria-hidden="true">
                  <Play size={24} fill="#ffffff" color="#ffffff" />
                </span>
                <span className="ref-video-pill" aria-hidden="true">
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="#fff">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  Tap to Play Video
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ref-detail-media-col">
      <div
        className={`ref-detail-stage ${
          isPortrait ? "ref-detail-stage--portrait" : ""
        }`}
        data-media-orientation={isPortrait ? "portrait" : "landscape"}
      >
        <div
          className={`ref-detail-hero ${
            isPortrait ? "ref-detail-hero--portrait" : ""
          } ${!heroImgLoaded ? "shimmer" : ""}`}
          style={mediaDims ? { aspectRatio: clampedAspectRatio } : undefined}
        >
          <img
            ref={imgRef}
            src={posterSrc}
            alt={displayTitle}
            decoding="async"
            onLoad={handleImageLoad}
            onError={() => setHeroImgLoaded(true)}
            className={heroImgLoaded ? "kova-img-ready" : "kova-img-loading"}
          />
        </div>
      </div>
    </div>
  );
}
