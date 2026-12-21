"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Search,
  ShoppingBag,
} from "lucide-react";
import type { Vendor, Product } from "@/lib/types";
import { getInitials, formatBusinessName } from "@/lib/format";
import { groupProductsByCategory } from "@/lib/categories";
import { KovaFooter } from "./KovaFooter";
import { ListingCard } from "./ListingCard";
import { UserProfileModal } from "./UserProfileModal";

export interface StorefrontProduct extends Product {
  effectiveAvailable: boolean;
  effectiveRemaining: number;
}

interface StorefrontClientProps {
  vendor: Vendor;
  products: StorefrontProduct[];
  basePath?: string;
}

function VerifiedSeal({ size = 22, tier }: { size?: number; tier?: Vendor["verificationTier"] }) {
  const fill = tier === "GOLD" ? "#D97706" : "#1D9BF0";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-label={tier === "GOLD" ? "Gold verified" : "Verified"}
    >
      <path
        d="M12 1.75l2.37 1.72 2.9-.31 1.18 2.68 2.68 1.18-.31 2.9L22.25 12l-1.72 2.37.31 2.9-2.68 1.18-1.18 2.68-2.9-.31L12 22.25l-2.37-1.72-2.9.31-1.18-2.68-2.68-1.18.31-2.9L1.75 12l1.72-2.37-.31-2.9 2.68-1.18 1.18-2.68 2.9.31L12 1.75z"
        fill={fill}
        stroke="#FFFFFF"
        strokeWidth="1.5"
      />
      <path
        d="M8.6 12.2l2.2 2.2 4.6-4.8"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CategoryShelfRow({
  categoryName,
  products,
  storeBasePath,
}: {
  categoryName: string;
  products: StorefrontProduct[];
  storeBasePath: string;
}) {
  const shelfRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(products.length > 2);

  const updateScrollEdges = useCallback(() => {
    const el = shelfRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(maxScroll - el.scrollLeft > 8);
  }, []);

  useEffect(() => {
    updateScrollEdges();
    const el = shelfRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => updateScrollEdges());
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateScrollEdges, products.length]);

  const scrollByStep = (direction: -1 | 1) => {
    const el = shelfRef.current;
    if (!el) return;
    const step = Math.max(220, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  return (
    <div
      className={`category-shelf-wrap ${
        canScrollRight ? "category-shelf-wrap--more-right" : ""
      }`}
    >
      {canScrollLeft && (
        <button
          type="button"
          className="category-shelf-nav category-shelf-nav--left"
          onClick={() => scrollByStep(-1)}
          aria-label={`Scroll ${categoryName} left`}
        >
          <ChevronLeft size={18} strokeWidth={2.1} />
        </button>
      )}

      <div
        ref={shelfRef}
        onScroll={updateScrollEdges}
        className={`category-shelf ${
          products.length <= 2
            ? "category-shelf--compact"
            : "category-shelf--peek"
        }`}
      >
        {products.map((product) => (
          <div key={product.id} className="category-shelf__item">
            <ListingCard
              product={product}
              href={`${storeBasePath}/product/${encodeURIComponent(product.slug || product.id)}`}
            />
          </div>
        ))}
      </div>

      {canScrollRight && (
        <button
          type="button"
          className="category-shelf-nav category-shelf-nav--right"
          onClick={() => scrollByStep(1)}
          aria-label={`Scroll ${categoryName} right`}
        >
          <ChevronRight size={18} strokeWidth={2.1} />
        </button>
      )}
    </div>
  );
}

export function StorefrontClient({
  vendor,
  products,
  basePath,
}: StorefrontClientProps) {
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const [liveRating] = useState(vendor.rating);

  const displayName = formatBusinessName(vendor.fullName);
  const storeBasePath =
    basePath && basePath !== "/" ? basePath : `/store/${encodeURIComponent(vendor.username)}`;
  const searchHref = storeBasePath;

  const categoryGroups = useMemo(
    () => groupProductsByCategory(products, vendor),
    [products, vendor]
  );

  const getCategoryHref = (slug: string) =>
    `${storeBasePath}#cat-heading-${encodeURIComponent(slug)}`;

  useEffect(() => {
    router.prefetch(searchHref);
  }, [router, searchHref]);

  return (
    <>
      <main id="main" className="ref-storefront">
        {/* Sleek, Airy Minimal Profile Section */}
        <section className="showroom-profile-minimal" aria-label="Business profile">
          <div className="container">
            {/* Airy Top Bar: Larger Icon-Only Search positioned top-right with generous breathing room */}
            <div className="showroom-topbar-row">
              <Link
                href={searchHref}
                prefetch={true}
                className="showroom-search-icon-link"
                aria-label={`Search ${displayName}`}
                title="Search listings"
              >
                <Search size={24} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </div>

            <div className="showroom-profile__inner">
              <button
                type="button"
                className="showroom-profile__trigger"
                onClick={() => setProfileOpen(true)}
                title="View business profile details"
              >
                <div className="showroom-avatar showroom-avatar--minimal">
                  <div className="showroom-avatar__ring showroom-avatar__ring--minimal">
                    {vendor.avatarUrl ? (
                      <img src={vendor.avatarUrl} alt={displayName} />
                    ) : (
                      getInitials(displayName)
                    )}
                  </div>
                  {vendor.verificationStatus === "verified" && (
                    <span className="showroom-avatar__seal">
                      <VerifiedSeal size={22} tier={vendor.verificationTier} />
                    </span>
                  )}
                </div>

                <h1 className="showroom-profile__name">{displayName}</h1>
                <p className="showroom-profile__category">
                  {vendor.categoryBadge || vendor.role}
                </p>
              </button>
            </div>

            {/* Subtle Short Decorative Divider with Centered Ornament & Fading Edges */}
            <div className="showroom-divider" aria-hidden="true">
              <span className="showroom-divider__line showroom-divider__line--left" />
              <span className="showroom-divider__ornament">
                <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                  <path
                    d="M6 0.8L7.45 4.55L11.2 6L7.45 7.45L6 11.2L4.55 7.45L0.8 6L4.55 4.55L6 0.8Z"
                    fill="currentColor"
                  />
                </svg>
              </span>
              <span className="showroom-divider__line showroom-divider__line--right" />
            </div>
          </div>
        </section>

        {/* Airbnb-Inspired Product Category Sections */}
        <section
          className="container ref-listings-section ref-listings-section--minimal"
          aria-label="Product categories"
        >
          {categoryGroups.length === 0 ? (
            <div className="empty-state">
              <ShoppingBag size={26} style={{ marginInline: "auto" }} />
              <h3>This Showroom has no listings yet.</h3>
              <p>Check back soon for new products and properties.</p>
            </div>
          ) : (
            <div className="category-sections">
              {categoryGroups.map((group) => (
                <section
                  key={group.slug}
                  className="category-section"
                  aria-labelledby={`cat-heading-${group.slug}`}
                >
                  <Link
                    href={getCategoryHref(group.slug)}
                    prefetch={true}
                    className="category-section__header"
                    aria-label={`View all products in ${group.name}`}
                  >
                    <h2
                      id={`cat-heading-${group.slug}`}
                      className="category-section__title"
                    >
                      {group.name}
                    </h2>
                    <span
                      className="category-section__arrow"
                      aria-hidden="true"
                    >
                      <ArrowRight size={15} strokeWidth={2.1} />
                    </span>
                  </Link>

                  <CategoryShelfRow
                    categoryName={group.name}
                    products={group.products}
                    storeBasePath={storeBasePath}
                  />
                </section>
              ))}
            </div>
          )}
        </section>
      </main>

      <KovaFooter vendor={vendor} />

      <UserProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        vendor={vendor}
        rating={liveRating}
        listingsCount={vendor.stats.posts}
      />
    </>
  );
}
