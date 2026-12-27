"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plug,
  Droplet,
  DoorClosed,
  ShieldCheck,
  Sparkles,
  MapPin,
  Share2,
  Camera,
  Smartphone,
} from "lucide-react";
import type { Vendor, Product, VendorRating } from "@/lib/types";
import {
  formatKoboAsNaira,
  formatNaira,
  formatBusinessName,
  formatListingTitle,
} from "@/lib/format";
import {
  getListingDisplayCategory,
  isAgentProfile,
} from "@/lib/categories";
import {
  buildAppContinueUrl,
  buildProductCanonicalUrl,
  persistDeferredDeepLink,
} from "@/lib/deepLink";
import { captureProductSnapshot } from "@/lib/captureProductSnapshot";
import { AdaptiveMediaShowcase } from "./AdaptiveMediaShowcase";
import { ShareProductModal } from "./ShareProductModal";
import {
  CaptureFeedback,
  type SavedCaptureState,
} from "./CaptureFeedbackModal";
import { KovaFooter } from "./KovaFooter";

interface ProductDetailClientProps {
  product: Product;
  vendor: Vendor;
  effectiveAvailable: boolean;
  effectiveRemaining: number;
  unavailableReason: string | null;
  initialReviews?: VendorRating[];
}

function AmenityIcon({ label }: { label: string }) {
  const lower = label.toLowerCase();
  if (lower.includes("electric") || lower.includes("power")) {
    return <Plug size={14} strokeWidth={1.7} color="var(--ink-soft)" />;
  }
  if (lower.includes("water")) {
    return <Droplet size={14} strokeWidth={1.7} color="var(--ink-soft)" />;
  }
  if (lower.includes("wardrobe")) {
    return <DoorClosed size={14} strokeWidth={1.7} color="var(--ink-soft)" />;
  }
  if (lower.includes("security")) {
    return <ShieldCheck size={14} strokeWidth={1.7} color="var(--ink-soft)" />;
  }
  return <Sparkles size={14} strokeWidth={1.7} color="var(--ink-soft)" />;
}

export function ProductDetailClient({
  product,
  vendor,
  effectiveAvailable,
  effectiveRemaining,
  unavailableReason,
}: ProductDetailClientProps) {
  const router = useRouter();

  const [shareOpen, setShareOpen] = useState(false);
  const [capturingQuick, setCapturingQuick] = useState(false);
  const [savedCapture, setSavedCapture] = useState<SavedCaptureState | null>(
    null
  );

  const displayName = formatBusinessName(vendor.fullName);
  const displayTitle = formatListingTitle(product);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [product.id]);

  const vendorBasePath = `/store/${encodeURIComponent(vendor.username)}`;
  const backHref = vendorBasePath;
  const backLabel = "Back to Showroom";

  const displayCategory = getListingDisplayCategory(
    product,
    isAgentProfile(vendor)
  );

  const appContinueHref = buildAppContinueUrl(product.id, vendor.username);

  useEffect(() => {
    router.prefetch(backHref);
    router.prefetch(appContinueHref);
  }, [router, backHref, appContinueHref]);

  const isProperty =
    product.category.toLowerCase().includes("propert") ||
    product.category.toLowerCase().includes("apartment");

  const handleContinueToKova = () => {
    persistDeferredDeepLink({
      productId: product.id,
      vendorUsername: vendor.username,
      productUrl: buildProductCanonicalUrl(product.slug || product.id),
      createdAt: new Date().toISOString(),
    });
    router.push(appContinueHref);
  };

  const handleCaptureDetails = async () => {
    setCapturingQuick(true);
    try {
      const productUrl = buildProductCanonicalUrl(product.slug || product.id);
      const result = await captureProductSnapshot({
        product,
        vendor,
        productUrl,
      });
      if (result.ok && result.dataUrl && result.fileName) {
        setSavedCapture({
          dataUrl: result.dataUrl,
          fileName: result.fileName,
          capturedMediaSrc: result.capturedMediaSrc,
          product,
          vendor,
          displayCategory,
          productUrl,
        });
      }
    } finally {
      setCapturingQuick(false);
    }
  };

  return (
    <>
      <div className="kova-subbar">
        <div className="container kova-subbar__inner">
          <Link href={backHref} prefetch={true} className="kova-subbar__left">
            <ArrowLeft size={16} />
            <span>{backLabel}</span>
          </Link>

          <span className="kova-subbar__vendor">{displayName}</span>
        </div>
      </div>

      <main id="main" className="ref-detail-page">
        <div className="ref-detail-shell">
          {/* 1. Auto-Adaptive Media Showcase (Honors Uploaded Video & Image Dimensions) */}
          <AdaptiveMediaShowcase
            product={product}
            displayTitle={displayTitle}
          />

          {/* 2. Clean Product Details Sheet (No Vendor Profile Card, No Internal Product ID) */}
          <div className="ref-detail-sheet">
            <div className="ref-detail-sheet__inner">
              <div className="ref-detail-eyebrow">
                <span className="ref-detail-cat-pill">{displayCategory}</span>
                {!isProperty && effectiveAvailable && (
                  <span className="kova-stock-pill">
                    {effectiveRemaining} available
                  </span>
                )}
                {isProperty && (
                  <span className="kova-stock-pill">Verified Listing</span>
                )}
              </div>

              <h1 className="ref-detail-title">{displayTitle}</h1>

              <hr className="ref-detail-title-divider" />

              <div className="ref-detail-price">
                <span>
                  {product.priceKobo !== undefined
                    ? formatKoboAsNaira(product.priceKobo)
                    : formatNaira(product.price)}
                  {product.pricePeriod ? (
                    <span className="ref-detail-price__period">
                      {" "}
                      / {product.pricePeriod.replace(/^Per\s+/i, "")}
                    </span>
                  ) : null}
                </span>
              </div>

              <div className="ref-detail-loc">
                <MapPin size={13} aria-hidden="true" />
                <span>{product.location}</span>
              </div>

              {!effectiveAvailable && (
                <div
                  className="kova-sheet-error"
                  style={{ marginTop: "0.9rem", marginBottom: 0 }}
                >
                  <span>
                    {unavailableReason ||
                      "Sorry, this item is currently unavailable."}
                  </span>
                </div>
              )}

              <div className="ref-desc-block">
                <h2 className="ref-desc-heading">About this listing</h2>
                <p className="ref-desc-text">{product.description}</p>
              </div>

              {isProperty ? (
                <div className="kova-info-grid kova-info-grid--three">
                  <div className="kova-info-tile">
                    <div className="ref-fee-label">Inspection</div>
                    <div className="ref-fee-val">
                      {product.inspectionFeeDisplayKobo !== undefined
                        ? formatKoboAsNaira(product.inspectionFeeDisplayKobo)
                        : formatNaira(product.inspectionFee ?? 0)}
                    </div>
                  </div>
                  <div className="kova-info-tile">
                    <div className="ref-fee-label">Caution fee</div>
                    <div className="ref-fee-val">
                      {formatNaira(product.cautionFee ?? 0)}
                    </div>
                  </div>
                  <div className="kova-info-tile">
                    <div className="ref-fee-label">Agent fee</div>
                    <div className="ref-fee-val">
                      {product.agentFeeDisplayKobo !== undefined
                        ? formatKoboAsNaira(product.agentFeeDisplayKobo)
                        : formatNaira(product.agentFee ?? 0)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="kova-info-grid">
                  <div className="kova-info-tile">
                    <div className="ref-fee-label">Condition</div>
                    <div className="ref-fee-val">{product.condition}</div>
                  </div>
                  <div className="kova-info-tile">
                    <div className="ref-fee-label">Availability</div>
                    <div className="ref-fee-val">
                      {effectiveAvailable ? "In Stock" : "Unavailable"}
                    </div>
                  </div>
                </div>
              )}

              {product.amenities && product.amenities.length > 0 && (
                <div className="kova-amenities-block">
                  <h2 className="ref-desc-heading">Amenities</h2>
                  <div className="kova-amenities-list">
                    {product.amenities.map((item) => (
                      <div key={item} className="kova-amenity-row">
                        <AmenityIcon label={item} />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Share & Capture Details Row */}
              <div className="kova-share-bar">
                <button
                  type="button"
                  className="kova-secondary-action"
                  onClick={() => setShareOpen(true)}
                >
                  <Share2 size={15} aria-hidden="true" />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  className="kova-secondary-action"
                  onClick={handleCaptureDetails}
                  disabled={capturingQuick}
                >
                  <Camera size={15} aria-hidden="true" />
                  <span>
                    {capturingQuick ? "Capturing..." : "Capture Details"}
                  </span>
                </button>
              </div>

              {/* Compact Single-Line Solid-Green CTA */}
              <div className="ref-detail-cta-wrap">
                {effectiveAvailable ? (
                  <button
                    type="button"
                    onClick={handleContinueToKova}
                    className="ref-make-payment-btn ref-make-payment-btn--download"
                  >
                    <Smartphone size={15} aria-hidden="true" />
                    <span>Download Kova to Chat and Make Payments</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ref-make-payment-btn ref-make-payment-btn--download"
                    disabled
                  >
                    Currently Unavailable
                  </button>
                )}

                <p className="ref-detail-trust-note">
                  <ShieldCheck size={13} aria-hidden="true" />
                  <span>
                    Chat with the vendor and complete your payment inside Kova.
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <KovaFooter vendor={vendor} />

      <ShareProductModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        product={product}
        vendor={vendor}
      />

      <CaptureFeedback
        capture={savedCapture}
        onDismiss={() => setSavedCapture(null)}
      />
    </>
  );
}
