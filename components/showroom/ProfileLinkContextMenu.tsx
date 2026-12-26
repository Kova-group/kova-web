"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { profileShareMessage, type ShareAccountRole } from "@/lib/share/messages";
import { Icon } from "./Icons";
import styles from "./Showroom.module.css";

type MenuState = {
  url: string;
  title: string;
  x: number;
  y: number;
  mobile: boolean;
};

const MENU_WIDTH = 220;
const MENU_HEIGHT = 104;
const VIEWPORT_PADDING = 12;
const LONG_PRESS_MS = 520;
const MOVE_CANCEL_PX = 10;

async function copyText(value: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to legacy textarea copy.
    }
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function getLinkPayload(anchor: HTMLAnchorElement): { url: string; title: string } | null {
  const rawHref = anchor.getAttribute("href");
  if (!rawHref || rawHref.startsWith("#")) return null;
  const resolved = anchor.href;
  if (!resolved || /^javascript:/i.test(resolved)) return null;
  const heading = anchor.querySelector("h2, h3, h4")?.textContent?.trim();
  const label = anchor.getAttribute("aria-label")?.trim();
  const text = anchor.textContent?.trim();
  const title = (heading || label || text || document.title || "Kova").slice(0, 120);
  return { url: resolved, title };
}

function isProfileLinkUrl(targetUrl: string, profileUrl?: string): boolean {
  if (!profileUrl) return false;
  try {
    const a = new URL(targetUrl);
    const b = new URL(profileUrl);
    return a.origin === b.origin && a.pathname.replace(/\/+$/, "") === b.pathname.replace(/\/+$/, "");
  } catch {
    return false;
  }
}

export function ProfileLinkContextMenu({ accountRole = "vendor", profileUrl }: {
  accountRole?: ShareAccountRole;
  profileUrl?: string;
}) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [toast, setToast] = useState<string>("");
  const menuRef = useRef<HTMLDivElement>(null);
  const firstItemRef = useRef<HTMLButtonElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressClickRef = useRef(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast("");
    }, 2200);
  }, []);

  const closeMenu = useCallback(() => {
    suppressClickRef.current = false;
    setMenu(null);
  }, []);

  const openMenuAt = useCallback((anchor: HTMLAnchorElement, clientX: number, clientY: number, mobile: boolean) => {
    const payload = getLinkPayload(anchor);
    if (!payload) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const clampedX = Math.max(VIEWPORT_PADDING, Math.min(clientX, vw - MENU_WIDTH - VIEWPORT_PADDING));
    const clampedY = Math.max(VIEWPORT_PADDING, Math.min(clientY, vh - MENU_HEIGHT - VIEWPORT_PADDING));
    setMenu({
      url: payload.url,
      title: payload.title,
      x: clampedX,
      y: clampedY,
      mobile,
    });
  }, []);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>('[data-kova-profile="true"]');
    if (!root) return;

    let pressTimer: ReturnType<typeof setTimeout> | null = null;
    let startX = 0;
    let startY = 0;

    const cancelPress = () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    const handleContextMenu = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(target instanceof HTMLAnchorElement) || !root.contains(target)) return;
      if (!getLinkPayload(target)) return;
      event.preventDefault();
      event.stopPropagation();
      const isNarrow = window.innerWidth <= 700;
      openMenuAt(target, event.clientX, event.clientY, isNarrow);
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        cancelPress();
        return;
      }
      const touch = event.touches[0];
      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(target instanceof HTMLAnchorElement) || !root.contains(target)) return;
      if (!getLinkPayload(target)) return;

      startX = touch.clientX;
      startY = touch.clientY;
      cancelPress();
      pressTimer = setTimeout(() => {
        suppressClickRef.current = true;
        openMenuAt(target, startX, startY, true);
      }, LONG_PRESS_MS);
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (!pressTimer || event.touches.length !== 1) {
        cancelPress();
        return;
      }
      const touch = event.touches[0];
      if (Math.hypot(touch.clientX - startX, touch.clientY - startY) > MOVE_CANCEL_PX) {
        cancelPress();
      }
    };

    const handleClickCapture = (event: MouseEvent) => {
      if (!suppressClickRef.current) return;
      suppressClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    };

    root.addEventListener("contextmenu", handleContextMenu);
    root.addEventListener("touchstart", handleTouchStart, { passive: true });
    root.addEventListener("touchmove", handleTouchMove, { passive: true });
    root.addEventListener("touchend", cancelPress, { passive: true });
    root.addEventListener("touchcancel", cancelPress, { passive: true });
    root.addEventListener("click", handleClickCapture, true);

    return () => {
      cancelPress();
      root.removeEventListener("contextmenu", handleContextMenu);
      root.removeEventListener("touchstart", handleTouchStart);
      root.removeEventListener("touchmove", handleTouchMove);
      root.removeEventListener("touchend", cancelPress);
      root.removeEventListener("touchcancel", cancelPress);
      root.removeEventListener("click", handleClickCapture, true);
    };
  }, [openMenuAt]);

  useEffect(() => {
    if (!menu) return;
    firstItemRef.current?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      if (menuRef.current && event.target instanceof Node && !menuRef.current.contains(event.target)) {
        closeMenu();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
      }
    };
    const handleDismiss = () => closeMenu();

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleDismiss, { passive: true });
    window.addEventListener("resize", handleDismiss, { passive: true });

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleDismiss);
      window.removeEventListener("resize", handleDismiss);
    };
  }, [closeMenu, menu]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleShare = async () => {
    if (!menu) return;
    const { url, title } = menu;
    closeMenu();
    const isProfile = isProfileLinkUrl(url, profileUrl);
    const promo = isProfile ? profileShareMessage(accountRole) : undefined;
    const clipboardValue = promo ? `${promo}\n${url}` : url;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share(promo ? { title, text: promo, url } : { title, url });
        return;
      }
      const copied = await copyText(clipboardValue);
      showToast(copied ? "Link copied" : "Could not share link");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      const copied = await copyText(clipboardValue);
      showToast(copied ? "Link copied" : "Could not share link");
    }
  };

  const handleCopy = async () => {
    if (!menu) return;
    const { url } = menu;
    closeMenu();
    const isProfile = isProfileLinkUrl(url, profileUrl);
    const clipboardValue = isProfile ? `${profileShareMessage(accountRole)}\n${url}` : url;
    const copied = await copyText(clipboardValue);
    showToast(copied ? "Link copied" : "Could not copy link");
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <>
      {menu ? (
        <div
          className={menu.mobile ? styles.linkMenuBackdrop : undefined}
          onClick={menu.mobile ? (event) => {
            if (event.target === event.currentTarget) closeMenu();
          } : undefined}
        >
          <div
            ref={menuRef}
            role="menu"
            aria-label="Link options"
            className={`${styles.linkContextMenu}${menu.mobile ? ` ${styles.linkContextMenuMobile}` : ""}`}
            style={menu.mobile ? undefined : { top: `${menu.y}px`, left: `${menu.x}px` }}
            onContextMenu={(event) => event.preventDefault()}
          >
            <button
              ref={firstItemRef}
              type="button"
              role="menuitem"
              className={styles.linkContextItem}
              onClick={handleShare}
            >
              <Icon name="share" width="16" height="16" />
              <span>Share Link</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className={styles.linkContextItem}
              onClick={handleCopy}
            >
              <Icon name="copy" width="16" height="16" />
              <span>Copy Link Address</span>
            </button>
          </div>
        </div>
      ) : null}
      {toast ? (
        <div className={styles.linkToast} role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </>,
    document.body,
  );
}
