"use client";

import React, { useState, useEffect } from "react";
import { X, Copy, Check, MessageSquare, Link2 } from "lucide-react";
import type { Product, Vendor } from "@/lib/types";
import { formatBusinessName, formatListingTitle, formatNaira } from "@/lib/format";
import { buildProductCanonicalUrl } from "@/lib/deepLink";
import {
  captureProductSnapshot,
  shareCapturedProductOnWhatsApp,
  WHATSAPP_SHARE_MESSAGE,
} from "@/lib/captureProductSnapshot";

interface ShareProductModalProps {
  open: boolean;
  onClose: () => void;
  product: Product;
  vendor: Vendor;
}

export function ShareProductModal({
  open,
  onClose,
  product,
  vendor,
}: ShareProductModalProps) {
  const [productUrl, setProductUrl] = useState(() =>
    buildProductCanonicalUrl(product.slug || product.id)
  );
  const [copied, setCopied] = useState(false);
  const [sharingWhatsApp, setSharingWhatsApp] = useState(false);

  const displayTitle = formatListingTitle(product);
  const vendorHandle = formatBusinessName(vendor.fullName);
  const priceLabel = `${formatNaira(product.price)}${
    product.pricePeriod
      ? ` / ${product.pricePeriod.replace(/^Per\s+/i, "")}`
      : ""
  }`;

  useEffect(() => {
    if (!open) return;
    setProductUrl(buildProductCanonicalUrl(product.slug || product.id));
    setCopied(false);
  }, [open, product.id]);

  if (!open) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(productUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = productUrl;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleShareWhatsApp = async () => {
    setSharingWhatsApp(true);
    try {
      const result = await captureProductSnapshot({
        product,
        vendor,
        productUrl,
      });
      if (result.ok && result.dataUrl && result.fileName) {
        await shareCapturedProductOnWhatsApp({
          dataUrl: result.dataUrl,
          fileName: result.fileName,
        });
      }
    } finally {
      setSharingWhatsApp(false);
    }
  };

  return (
    <div
      className="kova-modal-backdrop kova-modal-backdrop--share"
      role="dialog"
      aria-modal="true"
      aria-label="Share product details"
      onClick={onClose}
    >
      <div
        className="kova-share-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kova-share-modal__head">
          <div>
            <h2 className="kova-share-modal__title">Share Product Details</h2>
            <p className="kova-share-modal__sub">
              Copy the product link or share via WhatsApp
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="kova-sheet__close"
            aria-label="Close share modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Exact Product Preview Card */}
        <div className="kova-share-preview">
          <img
            src={product.images[0] || "/listings/flat-exterior.jpg"}
            alt={displayTitle}
            className="kova-share-preview__img"
          />
          <div className="kova-share-preview__info">
            <div className="kova-share-preview__name">{displayTitle}</div>
            <div className="kova-share-preview__price">{priceLabel}</div>
            <div className="kova-share-preview__meta">
              {vendorHandle} · {product.location}
            </div>
          </div>
        </div>

        {/* Unique Product Link Box */}
        <div className="kova-share-link-box">
          <Link2 size={14} aria-hidden="true" />
          <input
            type="text"
            readOnly
            value={productUrl}
            aria-label="Unique product link"
            className="kova-share-link-input"
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            type="button"
            className="kova-share-copy-pill"
            onClick={copyLink}
          >
            {copied ? (
              <>
                <Check size={13} />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy size={13} />
                <span>Copy Link</span>
              </>
            )}
          </button>
        </div>

        {/* Full-Width Solid Green WhatsApp Share Button */}
        <div className="kova-share-actions">
          <button
            type="button"
            onClick={handleShareWhatsApp}
            disabled={sharingWhatsApp}
            className="ref-make-payment-btn ref-make-payment-btn--compact kova-share-whatsapp-btn"
            data-whatsapp-message={WHATSAPP_SHARE_MESSAGE}
          >
            <MessageSquare size={16} aria-hidden="true" />
            <span>
              {sharingWhatsApp ? "Opening WhatsApp..." : "Share via WhatsApp"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
