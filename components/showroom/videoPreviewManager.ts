"use client";

export type ThumbnailResult =
  | { status: "ok"; dataUrl: string }
  | { status: "cors" | "error" };

const CACHE_PREFIX = "kova:vthumb:v1:";
const CACHE_INDEX_KEY = "kova:vthumb:v1:index";
const MAX_CACHE_ENTRIES = 30;
const MAX_CONCURRENT_EXTRACTIONS = 2;
const MAX_THUMBNAIL_DIMENSION = 480;
const EXTRACTION_TIMEOUT_MS = 10_000;
const MIN_ACTIVE_RATIO = 0.45;

const memoryCache = new Map<string, ThumbnailResult>();
const inFlight = new Map<string, Promise<ThumbnailResult>>();

type QueueItem = {
  run: () => void;
};

const extractionQueue: QueueItem[] = [];
let activeExtractions = 0;

function drainQueue(): void {
  while (activeExtractions < MAX_CONCURRENT_EXTRACTIONS && extractionQueue.length > 0) {
    const next = extractionQueue.shift();
    if (!next) break;
    activeExtractions += 1;
    next.run();
  }
}

function readSessionCache(url: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.sessionStorage.getItem(`${CACHE_PREFIX}${url}`);
    return value && value.startsWith("data:image/") ? value : null;
  } catch {
    return null;
  }
}

function writeSessionCache(url: string, dataUrl: string): void {
  if (typeof window === "undefined") return;
  try {
    const rawIndex = window.sessionStorage.getItem(CACHE_INDEX_KEY);
    const index: string[] = rawIndex ? (JSON.parse(rawIndex) as string[]) : [];
    const filtered = index.filter((item) => item !== url);
    filtered.push(url);

    while (filtered.length > MAX_CACHE_ENTRIES) {
      const oldest = filtered.shift();
      if (oldest) {
        window.sessionStorage.removeItem(`${CACHE_PREFIX}${oldest}`);
      }
    }

    window.sessionStorage.setItem(`${CACHE_PREFIX}${url}`, dataUrl);
    window.sessionStorage.setItem(CACHE_INDEX_KEY, JSON.stringify(filtered));
  } catch {
    // Storage quota exceeded or unavailable (e.g., private browsing). Keep memory cache only.
  }
}

export function getCachedThumbnail(url: string): ThumbnailResult | null {
  const inMemory = memoryCache.get(url);
  if (inMemory) return inMemory;
  const persisted = readSessionCache(url);
  if (persisted) {
    const hit: ThumbnailResult = { status: "ok", dataUrl: persisted };
    memoryCache.set(url, hit);
    return hit;
  }
  return null;
}

function isFrameMostlyDark(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const sampleSize = 8;
    const stepX = Math.max(1, Math.floor(width / sampleSize));
    const stepY = Math.max(1, Math.floor(height / sampleSize));
    let totalSamples = 0;
    let darkSamples = 0;

    for (let y = 0; y < height; y += stepY) {
      for (let x = 0; x < width; x += stepX) {
        const pixel = ctx.getImageData(x, y, 1, 1).data;
        const alpha = pixel[3] ?? 255;
        const luminance = 0.2126 * (pixel[0] ?? 0) + 0.7152 * (pixel[1] ?? 0) + 0.0722 * (pixel[2] ?? 0);
        totalSamples += 1;
        if (alpha < 10 || luminance < 14) darkSamples += 1;
      }
    }
    return totalSamples > 0 && darkSamples / totalSamples > 0.92;
  } catch {
    // SecurityError from tainted canvas should be handled by caller during toDataURL.
    return false;
  }
}

function captureFrame(video: HTMLVideoElement): { dataUrl: string; dark: boolean } | { error: "cors" | "error" } {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return { error: "error" };

  const scale = Math.min(1, MAX_THUMBNAIL_DIMENSION / Math.max(vw, vh));
  const width = Math.max(1, Math.round(vw * scale));
  const height = Math.max(1, Math.round(vh * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return { error: "error" };

  try {
    ctx.drawImage(video, 0, 0, width, height);
    const dark = isFrameMostlyDark(ctx, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
    if (!dataUrl || dataUrl === "data:,") return { error: "error" };
    return { dataUrl, dark };
  } catch (err) {
    if (err instanceof DOMException && err.name === "SecurityError") {
      return { error: "cors" };
    }
    return { error: "error" };
  }
}

function runFrameExtraction(url: string): Promise<ThumbnailResult> {
  return new Promise<ThumbnailResult>((resolve) => {
    if (typeof document === "undefined") {
      resolve({ status: "error" });
      return;
    }

    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.preload = "metadata";
    video.crossOrigin = "anonymous";

    let settled = false;
    let triedFallbackSeek = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      video.onloadedmetadata = null;
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      video.removeAttribute("src");
      try {
        video.load();
      } catch {
        // Ignore teardown issues in older browsers.
      }
    };

    const finish = (result: ThumbnailResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const attemptCapture = () => {
      if (settled) return;
      const captured = captureFrame(video);
      if ("error" in captured) {
        finish({ status: captured.error });
        return;
      }
      if (
        captured.dark &&
        !triedFallbackSeek &&
        Number.isFinite(video.duration) &&
        video.duration > 1.2
      ) {
        triedFallbackSeek = true;
        try {
          video.currentTime = Math.min(0.8, video.duration * 0.25);
          return;
        } catch {
          // Fall through and use the first captured frame.
        }
      }
      finish({ status: "ok", dataUrl: captured.dataUrl });
    };

    timer = setTimeout(() => {
      if (video.readyState >= 2) {
        attemptCapture();
      } else {
        finish({ status: "error" });
      }
    }, EXTRACTION_TIMEOUT_MS);

    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const target = duration > 0 ? Math.min(0.15, duration * 0.1) : 0.1;
      try {
        video.currentTime = target;
      } catch {
        if (video.readyState >= 2) attemptCapture();
      }
    };

    video.onseeked = () => {
      attemptCapture();
    };

    video.onloadeddata = () => {
      // If seeking is unsupported or instantaneous at t=0, ensure we still capture.
      if (video.currentTime === 0 && video.readyState >= 2) {
        attemptCapture();
      }
    };

    video.onerror = () => {
      // When crossOrigin="anonymous" triggers a load error on a server without CORS headers,
      // signal "cors" so the UI can fall back gracefully to native muted video preview.
      finish({ status: "cors" });
    };

    video.src = url;
    try {
      video.load();
    } catch {
      finish({ status: "error" });
    }
  });
}

export function extractVideoThumbnail(url: string): Promise<ThumbnailResult> {
  const cached = getCachedThumbnail(url);
  if (cached) return Promise.resolve(cached);

  const existing = inFlight.get(url);
  if (existing) return existing;

  const promise = new Promise<ThumbnailResult>((resolve) => {
    extractionQueue.push({
      run: () => {
        runFrameExtraction(url)
          .then((result) => {
            memoryCache.set(url, result);
            if (result.status === "ok") {
              writeSessionCache(url, result.dataUrl);
            }
            resolve(result);
          })
          .finally(() => {
            inFlight.delete(url);
            activeExtractions = Math.max(0, activeExtractions - 1);
            drainQueue();
          });
      },
    });
    drainQueue();
  });

  inFlight.set(url, promise);
  return promise;
}

/* ==========================================================================
   LAZY NEAR-VIEWPORT OBSERVER (prioritises visible thumbnails)
   ========================================================================== */

type NearViewportCallback = () => void;

const nearViewportCallbacks = new Map<Element, NearViewportCallback>();
let nearViewportObserver: IntersectionObserver | null = null;

function ensureNearViewportObserver(): IntersectionObserver | null {
  if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
    return null;
  }
  if (!nearViewportObserver) {
    nearViewportObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const callback = nearViewportCallbacks.get(entry.target);
          nearViewportObserver?.unobserve(entry.target);
          nearViewportCallbacks.delete(entry.target);
          callback?.();
        }
      },
      { rootMargin: "240px 0px", threshold: 0.01 },
    );
  }
  return nearViewportObserver;
}

export function observeNearViewport(element: Element, onVisible: NearViewportCallback): () => void {
  const observer = ensureNearViewportObserver();
  if (!observer) {
    const id = setTimeout(onVisible, 0);
    return () => clearTimeout(id);
  }
  nearViewportCallbacks.set(element, onVisible);
  observer.observe(element);
  return () => {
    nearViewportCallbacks.delete(element);
    observer.unobserve(element);
  };
}

/* ==========================================================================
   SINGLE ACTIVE VIDEO PLAYBACK MANAGER (IntersectionObserver)
   ========================================================================== */

type VideoEntry = {
  element: Element;
  setActive: (active: boolean) => void;
  ratio: number;
};

const registeredVideos = new Map<Element, VideoEntry>();
let activeEntry: VideoEntry | null = null;
let playbackObserver: IntersectionObserver | null = null;
let listenersAttached = false;
let scrollRaf = 0;

function shouldSkipAutoplay(): boolean {
  if (typeof window === "undefined") return true;
  if (document.hidden) return true;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return true;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return true;
  return false;
}

function setActiveVideo(next: VideoEntry | null): void {
  if (activeEntry === next) return;
  if (activeEntry) activeEntry.setActive(false);
  activeEntry = next;
  if (activeEntry) activeEntry.setActive(true);
}

function pickActiveVideo(): void {
  if (shouldSkipAutoplay() || registeredVideos.size === 0) {
    setActiveVideo(null);
    return;
  }

  const viewportCenterY = window.innerHeight / 2;
  const viewportCenterX = window.innerWidth / 2;
  let best: VideoEntry | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const entry of registeredVideos.values()) {
    if (entry.ratio < MIN_ACTIVE_RATIO) continue;
    const rect = entry.element.getBoundingClientRect();
    // Skip elements fully outside viewport bounds.
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) continue;
    if (rect.right <= 0 || rect.left >= window.innerWidth) continue;

    const dy = rect.top + rect.height / 2 - viewportCenterY;
    const dx = rect.left + rect.width / 2 - viewportCenterX;
    const dist = Math.hypot(dx, dy);
    const maxDist = Math.hypot(viewportCenterX, viewportCenterY) || 1;
    // Prefer higher visibility ratio, with viewport center proximity as the tie-breaker.
    const score = entry.ratio * 2 - dist / maxDist;
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }

  setActiveVideo(best);
}

function handleScroll(): void {
  if (scrollRaf || registeredVideos.size < 2) return;
  scrollRaf = window.requestAnimationFrame(() => {
    scrollRaf = 0;
    pickActiveVideo();
  });
}

function handleVisibilityChange(): void {
  pickActiveVideo();
}

function attachGlobalListeners(): void {
  if (listenersAttached || typeof window === "undefined") return;
  listenersAttached = true;
  window.addEventListener("scroll", handleScroll, { passive: true });
  document.addEventListener("visibilitychange", handleVisibilityChange);
}

function detachGlobalListeners(): void {
  if (!listenersAttached || typeof window === "undefined") return;
  listenersAttached = false;
  window.removeEventListener("scroll", handleScroll);
  document.removeEventListener("visibilitychange", handleVisibilityChange);
  if (scrollRaf) {
    window.cancelAnimationFrame(scrollRaf);
    scrollRaf = 0;
  }
}

function ensurePlaybackObserver(): IntersectionObserver | null {
  if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
    return null;
  }
  if (!playbackObserver) {
    playbackObserver = new IntersectionObserver(
      (entries) => {
        for (const item of entries) {
          const entry = registeredVideos.get(item.target);
          if (!entry) continue;
          entry.ratio = item.isIntersecting ? item.intersectionRatio : 0;
        }
        pickActiveVideo();
      },
      { threshold: [0, 0.25, 0.45, 0.65, 0.85, 1] },
    );
  }
  return playbackObserver;
}

export function registerVideoPreview(
  element: Element,
  setActive: (active: boolean) => void,
): () => void {
  const observer = ensurePlaybackObserver();
  if (!observer) return () => {};

  const entry: VideoEntry = { element, setActive, ratio: 0 };
  registeredVideos.set(element, entry);
  attachGlobalListeners();
  observer.observe(element);

  return () => {
    observer.unobserve(element);
    registeredVideos.delete(element);
    if (activeEntry === entry) {
      activeEntry = null;
      setActive(false);
    }
    if (registeredVideos.size === 0) {
      detachGlobalListeners();
      observer.disconnect();
      playbackObserver = null;
    } else {
      pickActiveVideo();
    }
  };
}
