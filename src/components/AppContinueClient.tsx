"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Info, ShieldCheck, Smartphone } from "lucide-react";
import type { Product, Vendor } from "@/lib/types";
import { formatListingTitle, formatNaira } from "@/lib/format";
import {
  buildAndroidIntentUrl,
  buildAppStoreDeferredUrl,
  buildNativeDeepLink,
  buildPlayStoreDeferredUrl,
  buildProductCanonicalUrl,
  buildProductPath,
  detectClientPlatform,
  persistDeferredDeepLink,
  readPendingDeepLinkClient,
  type ClientPlatform,
} from "@/lib/deepLink";
import { KovaFooter } from "./KovaFooter";

interface AppContinueClientProps {
  product: Product | null;
  vendor: Vendor | null;
}

function GooglePlayIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3.6 2.5C3.25 2.86 3.05 3.43 3.05 4.16V19.84C3.05 20.57 3.25 21.14 3.6 21.5L3.69 21.58L12.66 12.61V12.4V12.19L3.69 3.22L3.6 2.5Z"
        fill="currentColor"
      />
      <path
        d="M15.65 15.6L12.66 12.61V12.4V12.19L15.65 9.2L15.72 9.24L19.26 11.25C20.27 11.82 20.27 12.76 19.26 13.34L15.72 15.35L15.65 15.6Z"
        fill="currentColor"
        opacity="0.82"
      />
      <path
        d="M15.72 15.35L12.66 12.4L3.6 21.5C3.94 21.86 4.5 21.9 5.14 21.54L15.72 15.35Z"
        fill="currentColor"
        opacity="0.72"
      />
      <path
        d="M15.72 9.24L5.14 3.05C4.5 2.69 3.94 2.74 3.6 3.1L12.66 12.19L15.72 9.24Z"
        fill="currentColor"
        opacity="0.9"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.36 12.72c-.02-2.11 1.72-3.13 1.8-3.18-.98-1.44-2.51-1.63-3.05-1.65-1.29-.13-2.54.76-3.2.76-.66 0-1.67-.74-2.75-.72-1.41.02-2.72.83-3.44 2.1-1.48 2.57-.38 6.37 1.05 8.45.7 1.02 1.54 2.16 2.64 2.12 1.06-.04 1.46-.68 2.74-.68 1.28 0 1.64.68 2.75.66 1.14-.02 1.86-1.03 2.55-2.05.81-1.18 1.14-2.32 1.16-2.38-.03-.01-2.23-.86-2.25-3.43zM14.27 6.53c.58-.71.98-1.69.87-2.68-.84.03-1.87.56-2.47 1.27-.54.62-1.02 1.62-.89 2.58.94.07 1.9-.47 2.49-1.17z" />
    </svg>
  );
}

export function AppContinueClient({ product, vendor }: AppContinueClientProps) {
  const router = useRouter();
  const [platform, setPlatform] = useState<ClientPlatform>("desktop");
  const [openStatus, setOpenStatus] = useState<
    "idle" | "launching" | "not_installed"
  >("idle");
  const fallbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setPlatform(detectClientPlatform());
    return () => {
      if (fallbackTimerRef.current) {
        window.clearTimeout(fallbackTimerRef.current);
      }
    };
  }, []);

  // Preserve exact productId across reloads, app store download, and app opening
  useEffect(() => {
    if (product && vendor) {
      persistDeferredDeepLink({
        productId: product.id,
        vendorUsername: vendor.username,
        productUrl: buildProductCanonicalUrl(product.slug || product.id),
        createdAt: new Date().toISOString(),
      });
      return;
    }

    const stored = readPendingDeepLinkClient();
    if (stored?.productId) {
      router.replace(
        `/app/continue?productId=${encodeURIComponent(stored.productId)}${
          stored.vendorUsername
            ? `&vendor=${encodeURIComponent(stored.vendorUsername)}`
            : ""
        }`
      );
    }
  }, [product, vendor, router]);

  const displayTitle = product ? formatListingTitle(product) : "";
  const backHref =
    product && vendor
      ? `/store/${encodeURIComponent(vendor.username)}/product/${encodeURIComponent(product.slug || product.id)}`
      : "/";

  const currentOrigin =
    typeof window !== "undefined" ? window.location.origin : undefined;

  const playStoreUrl = product
    ? buildPlayStoreDeferredUrl(product.id, vendor?.username, currentOrigin)
    : "https://play.google.com/store/apps/details?id=com.kovamarketplace.app";
  const appStoreUrl = product
    ? buildAppStoreDeferredUrl(product.id, vendor?.username)
    : "";
  const nativeDeepLink = product
    ? buildNativeDeepLink(product.id, vendor?.username)
    : "kova://home";
  const androidIntentUrl = product
    ? buildAndroidIntentUrl(product.id, vendor?.username, currentOrigin)
    : playStoreUrl;

  const saveDeepLinkNow = () => {
    if (!product || !vendor) return;
    persistDeferredDeepLink({
      productId: product.id,
      vendorUsername: vendor.username,
      productUrl: buildProductCanonicalUrl(product.id),
      createdAt: new Date().toISOString(),
    });
  };

  const handleOpenInKovaApp = () => {
    saveDeepLinkNow();
    setOpenStatus("launching");

    const currentPlatform = detectClientPlatform();

    // Android Chrome natively resolves intent:// to Kova if installed, or automatically
    // opens Google Play with deferred referrer if Kova is NOT installed.
    if (currentPlatform === "android") {
      window.location.href = androidIntentUrl;
      return;
    }

    // iOS & Desktop: launch direct custom scheme and monitor visibility/blur to detect
    // whether the Kova app actually opened; if not, guide cleanly to store download.
    let appOpened = false;
    const handleLeave = () => {
      appOpened = true;
      setOpenStatus("idle");
      cleanup();
    };
    const cleanup = () => {
      if (fallbackTimerRef.current) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handleLeave);
      window.removeEventListener("blur", handleLeave);
    };
    const handleVisibility = () => {
      if (document.hidden) handleLeave();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handleLeave);
    window.addEventListener("blur", handleLeave);

    window.location.href = nativeDeepLink;

    fallbackTimerRef.current = window.setTimeout(() => {
      cleanup();
      if (!appOpened) {
        setOpenStatus("not_installed");
      }
    }, 1450);
  };

  const googlePlayTile = (
    <a
      key="play"
      href={playStoreUrl}
      onClick={saveDeepLinkNow}
      target="_blank"
      rel="noopener noreferrer"
      className="app-store-tile"
    >
      <span className="app-store-tile__icon">
        <GooglePlayIcon />
      </span>
      <span className="app-store-tile__copy">
        <small>Download on</small>
        <strong>Google Play</strong>
      </span>
    </a>
  );

  const appStoreTile = (
    <a
      key="apple"
      href={appStoreUrl}
      onClick={saveDeepLinkNow}
      target="_blank"
      rel="noopener noreferrer"
      className="app-store-tile"
    >
      <span className="app-store-tile__icon">
        <AppleIcon />
      </span>
      <span className="app-store-tile__copy">
        <small>Download on</small>
        <strong>Apple App Store</strong>
      </span>
    </a>
  );

  const orderedStoreTiles = !appStoreUrl
    ? [googlePlayTile]
    : platform === "ios"
      ? [appStoreTile, googlePlayTile]
      : [googlePlayTile, appStoreTile];

  return (
    <>
      <div className="kova-subbar">
        <div className="container kova-subbar__inner">
          <Link href={backHref} prefetch={true} className="kova-subbar__left">
            <ArrowLeft size={16} />
            <span>{product ? "Back to Product" : "Back to Showroom"}</span>
          </Link>
          <img
            src="/brand/kova-logo-main.svg"
            alt="Kova"
            height={18}
            style={{ height: 18, width: "auto" }}
          />
        </div>
      </div>

      <main id="main" className="app-handoff-page">
        <div className="container app-download-shell">
          {/* Compact Preserved Selected Product Card (No Internal Product ID) */}
          {product && (
            <div className="app-handoff-product-card app-handoff-product-card--compact">
              <img
                src={product.images[0] || "/listings/flat-exterior.jpg"}
                alt={displayTitle}
                className="app-handoff-product-card__img"
              />
              <div className="app-handoff-product-card__body">
                <div className="app-handoff-product-card__title">
                  {displayTitle}
                </div>
                <div className="app-handoff-product-card__meta">
                  <strong>
                    {formatNaira(product.price)}
                    {product.pricePeriod
                      ? ` / ${product.pricePeriod.replace(/^Per\s+/i, "")}`
                      : ""}
                  </strong>
                  <span>·</span>
                  <span>{product.location}</span>
                </div>
              </div>
            </div>
          )}

          {/* Compact, Single-Line Download & Open-App Card */}
          <section className="surface-card app-download-card app-download-card--compact">
            <h1 className="app-download-card__title app-download-card__title--compact">
              Download Kova to Chat and Make Payments
            </h1>
            <p className="app-download-card__desc app-download-card__desc--compact">
              Chat directly with the vendor and complete your purchase inside Kova.
            </p>

            {/* Action B: Open Directly in Kova App */}
            <button
              type="button"
              onClick={handleOpenInKovaApp}
              className="ref-make-payment-btn ref-make-payment-btn--compact"
              data-native-deeplink={nativeDeepLink}
              data-android-intent={androidIntentUrl}
            >
              <Smartphone size={17} aria-hidden="true" />
              <span>
                {openStatus === "launching"
                  ? "Opening Kova App..."
                  : "Open in Kova App"}
              </span>
            </button>

            {openStatus === "not_installed" && (
              <div className="app-open-status" role="status">
                <Info size={15} aria-hidden="true" />
                <span>
                  {platform === "ios"
                    ? "Kova wasn't detected on this iPhone. Download it from the Apple App Store below to open this product."
                    : "Kova isn't installed on this device. Download it from Google Play or the Apple App Store below."}
                </span>
              </div>
            )}

            <div className="app-download-divider" aria-hidden="true">
              <span>or download Kova</span>
            </div>

            {/* Action A: Download Kova App (Google Play & Apple App Store) */}
            <div className="app-store-grid">{orderedStoreTiles}</div>

            <div className="app-handoff-deeplink-note">
              <ShieldCheck size={14} aria-hidden="true" />
              <span>
                Your selected item opens automatically once you launch Kova.
              </span>
            </div>
          </section>
        </div>
      </main>

      <KovaFooter vendor={vendor} />
    </>
  );
}
