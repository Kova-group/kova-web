"use client";

import { useEffect, useLayoutEffect } from "react";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function scrollPageToTop(): void {
  try {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  } catch {
    window.scrollTo(0, 0);
  }
}

export function ProfileScrollTop() {
  useIsomorphicLayoutEffect(() => {
    const previousRestoration =
      "scrollRestoration" in window.history
        ? window.history.scrollRestoration
        : null;
    if (previousRestoration !== null) {
      window.history.scrollRestoration = "manual";
    }

    scrollPageToTop();
    // Ensure scroll remains at top after Next.js route hydration/frame paint.
    const raf = window.requestAnimationFrame(scrollPageToTop);

    const handlePageShow = () => {
      scrollPageToTop();
    };
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("pageshow", handlePageShow);
      if (previousRestoration !== null) {
        window.history.scrollRestoration = previousRestoration;
      }
    };
  }, []);

  return null;
}
