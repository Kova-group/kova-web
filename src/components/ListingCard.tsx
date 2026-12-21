"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { MapPin } from "lucide-react";
import type { StorefrontProduct } from "./StorefrontClient";
import { formatNaira, formatListingTitle } from "@/lib/format";
import { isPropertyListing } from "@/lib/categories";

interface ListingCardProps {
  product: StorefrontProduct;
  href: string;
}

export function ListingCard({ product, href }: ListingCardProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }
  }, []);

  const isProp = isPropertyListing(product);
  const displayTitle = formatListingTitle(product);

  return (
    <Link href={href} className="ref-listing-card">
      <div
        className={`ref-listing-card__media ${!loaded ? "shimmer" : ""}`}
      >
        <img
          ref={imgRef}
          src={product.images[0] || "/listings/smartphone.jpg"}
          alt={displayTitle}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className={loaded ? "kova-img-ready" : "kova-img-loading"}
        />
        {isProp && <span className="kova-prop-badge">Property</span>}
        {product.isVideo && (
          <>
            <span className="ref-video-play-dot" aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="#fff">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
            <span className="ref-video-pill" aria-label="Video listing">
              <svg
                width="8"
                height="8"
                viewBox="0 0 24 24"
                fill="#fff"
                aria-hidden="true"
              >
                <path d="M8 5v14l11-7z" />
              </svg>
              Video
            </span>
          </>
        )}
        {!product.effectiveAvailable && (
          <span className="ref-sold-tag">Unavailable</span>
        )}
      </div>

      <div className="ref-listing-card__meta">
        <h3
          className={`ref-listing-card__title ${
            isProp ? "ref-listing-card__title--property" : ""
          }`}
          title={displayTitle}
        >
          {displayTitle}
        </h3>
        <div className="ref-listing-card__price">
          {formatNaira(product.price)}
          {product.pricePeriod ? (
            <span className="ref-listing-card__period">
              {" "}
              / {product.pricePeriod.replace(/^Per\s+/i, "")}
            </span>
          ) : null}
        </div>
        {isProp ? (
          <div className="ref-listing-card__prop-loc">
            <MapPin size={11} aria-hidden="true" />
            <span>{product.location}</span>
          </div>
        ) : (
          <p className="ref-listing-card__desc">{product.description}</p>
        )}
      </div>
    </Link>
  );
}
