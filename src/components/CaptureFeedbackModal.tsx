"use client";

import React, { useState } from "react";
import { MapPin, MessageCircle, X } from "lucide-react";
import type { Product, Vendor } from "@/lib/types";
import {
  formatBusinessName,
  formatKoboAsNaira,
  formatListingTitle,
  formatNaira,
} from "@/lib/format";
import {
  shareCapturedProductOnWhatsApp,
  WHATSAPP_SHARE_MESSAGE,
} from "@/lib/captureProductSnapshot";

export interface SavedCaptureState {
  dataUrl: string;
  fileName: string;
  capturedMediaSrc?: string;
  product: Product;
  vendor: Vendor;
  displayCategory: string;
  productUrl: string;
}

interface CaptureFeedbackProps {
  capture: SavedCaptureState | null;
  onDismiss: () => void;
}

export function CaptureFeedback({ capture, onDismiss }: CaptureFeedbackProps) {
  const [sharing, setSharing] = useState(false);

  if (!capture) return null;

  const {
    product,
    vendor,
    displayCategory,
    dataUrl,
    fileName,
    capturedMediaSrc,
  } = capture;
  const displayTitle = formatListingTitle(product);
  const vendorHandle = formatBusinessName(vendor.fullName);
  const isProperty =
    product.category.toLowerCase().includes("propert") ||
    product.category.toLowerCase().includes("apartment");

  const handleShareWhatsApp = async () => {
    setSharing(true);
    try {
      await shareCapturedProductOnWhatsApp({
        dataUrl,
        fileName,
      });
    } finally {
      setSharing(false);
    }
  };

  return (
    <div
      className="kova-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Captured product details"
      onClick={onDismiss}
    >
      <div
        className="kova-capture-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kova-capture-modal__head">
          <h2 className="kova-share-modal__title">Captured Product Card</h2>
          <button
            type="button"
            onClick={onDismiss}
            className="kova-sheet__close"
            aria-label="Close captured card"
          >
            <X size={16} />
          </button>
        </div>

        {/* Exact Product Card Design matching the Product Details Page (No Internal Product ID) */}
        <div className="kova-captured-card">
          <div className="kova-captured-card__media">
            <img
              src={
                capturedMediaSrc ||
                product.images[0] ||
                "/listings/flat-exterior.jpg"
              }
              alt={displayTitle}
            />
          </div>

          <div className="kova-captured-card__body">
            <div className="ref-detail-eyebrow">
              <span className="ref-detail-cat-pill">{displayCategory}</span>
            </div>

            <h3 className="kova-captured-card__title">{displayTitle}</h3>

            <div className="kova-captured-card__price">
              {product.priceKobo !== undefined
                ? formatKoboAsNaira(product.priceKobo)
                : formatNaira(product.price)}
              {product.pricePeriod ? (
                <span className="ref-detail-price__period">
                  {" "}
                  / {product.pricePeriod.replace(/^Per\s+/i, "")}
                </span>
              ) : null}
            </div>

            <div className="ref-detail-loc">
              <MapPin size={13} aria-hidden="true" />
              <span>{product.location}</span>
            </div>

            <p className="kova-captured-card__desc">{product.description}</p>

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
                  <div className="ref-fee-label">Seller</div>
                  <div className="ref-fee-val">{vendorHandle}</div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Strictly Two Actions: Share on WhatsApp & Done */}
        <div className="kova-capture-modal__actions">
          <button
            type="button"
            className="ref-make-payment-btn ref-make-payment-btn--compact"
            onClick={handleShareWhatsApp}
            disabled={sharing}
            data-whatsapp-message={WHATSAPP_SHARE_MESSAGE}
          >
            <MessageCircle size={16} aria-hidden="true" />
            <span>{sharing ? "Opening WhatsApp..." : "Share on WhatsApp"}</span>
          </button>

          <button
            type="button"
            className="kova-secondary-action kova-capture-done-btn"
            onClick={onDismiss}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
