import React from "react";

export function ShowroomShimmerSkeleton() {
  return (
    <div
      className="shimmer-page"
      aria-busy="true"
      aria-label="Loading storefront listings"
    >
      <div className="container shimmer-profile">
        <div className="shimmer-topbar">
          <div className="shimmer shimmer-circle-sm" />
        </div>
        <div className="shimmer shimmer-avatar" />
        <div className="shimmer shimmer-title-lg" />
        <div className="shimmer shimmer-subtitle" />
        <div className="shimmer shimmer-divider-bar" />
      </div>

      <div className="container">
        <div className="category-sections">
          {Array.from({ length: 2 }).map((_, sIdx) => (
            <div key={sIdx} className="category-section">
              <div className="shimmer-cat-header">
                <div
                  className="shimmer"
                  style={{ width: sIdx === 0 ? 156 : 182, height: 22, borderRadius: 7 }}
                />
                <div
                  className="shimmer"
                  style={{ width: 34, height: 34, borderRadius: "50%" }}
                />
              </div>
              <div className="ref-listing-grid">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="shimmer-card">
                    <div className="shimmer shimmer-card__media" />
                    <div className="shimmer-card__meta">
                      <div className="shimmer shimmer-line shimmer-line--title" />
                      <div className="shimmer shimmer-line shimmer-line--price" />
                      <div className="shimmer shimmer-line shimmer-line--desc" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CategoryShimmerSkeleton() {
  return (
    <div
      className="shimmer-page"
      aria-busy="true"
      aria-label="Loading category listings"
    >
      <div className="category-page__bar">
        <div className="container category-page__bar-inner">
          <div className="shimmer" style={{ width: 88, height: 34, borderRadius: 999 }} />
          <div className="shimmer" style={{ width: 108, height: 18, borderRadius: 999 }} />
        </div>
      </div>

      <div className="container category-page__content">
        <div className="category-page__header">
          <div className="shimmer" style={{ width: 210, height: 28, borderRadius: 8 }} />
          <div
            className="shimmer"
            style={{ width: 130, height: 14, borderRadius: 6, marginTop: "0.45rem" }}
          />
        </div>

        <div className="ref-listing-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="shimmer-card">
              <div className="shimmer shimmer-card__media" />
              <div className="shimmer-card__meta">
                <div className="shimmer shimmer-line shimmer-line--title" />
                <div className="shimmer shimmer-line shimmer-line--price" />
                <div className="shimmer shimmer-line shimmer-line--desc" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProductDetailShimmerSkeleton() {
  return (
    <div
      className="shimmer-page"
      aria-busy="true"
      aria-label="Loading product details"
    >
      <div className="kova-subbar">
        <div className="container kova-subbar__inner">
          <div className="shimmer" style={{ width: 132, height: 20, borderRadius: 999 }} />
          <div className="shimmer" style={{ width: 88, height: 16, borderRadius: 999 }} />
        </div>
      </div>

      <div className="ref-detail-page">
        <div className="ref-detail-shell">
          <div
            className="shimmer"
            style={{ aspectRatio: "1 / 1.04", borderRadius: 22, width: "100%" }}
          />
          <div className="ref-detail-sheet">
            <div className="ref-detail-sheet__inner" style={{ display: "grid", gap: "0.95rem" }}>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <div className="shimmer" style={{ width: 96, height: 24, borderRadius: 999 }} />
                <div className="shimmer" style={{ width: 78, height: 24, borderRadius: 999 }} />
              </div>
              <div className="shimmer" style={{ width: "82%", height: 28, borderRadius: 8 }} />
              <div className="shimmer" style={{ width: "44%", height: 24, borderRadius: 8 }} />
              <div className="shimmer" style={{ width: "56%", height: 14, borderRadius: 6 }} />
              <div style={{ display: "grid", gap: "0.45rem", marginTop: "0.4rem" }}>
                <div className="shimmer" style={{ width: "100%", height: 13, borderRadius: 6 }} />
                <div className="shimmer" style={{ width: "92%", height: 13, borderRadius: 6 }} />
                <div className="shimmer" style={{ width: "68%", height: 13, borderRadius: 6 }} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.65rem" }}>
                <div className="shimmer" style={{ height: 58, borderRadius: 14 }} />
                <div className="shimmer" style={{ height: 58, borderRadius: 14 }} />
              </div>
              <div className="shimmer" style={{ width: "100%", height: 52, borderRadius: 15, marginTop: "0.3rem" }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SearchShimmerSkeleton() {
  return (
    <div
      className="shimmer-page"
      aria-busy="true"
      aria-label="Loading search"
    >
      <div className="search-page__bar">
        <div className="container search-page__bar-inner">
          <div className="shimmer" style={{ width: 40, height: 40, borderRadius: "50%" }} />
          <div className="shimmer" style={{ flex: 1, height: 46, borderRadius: 999 }} />
        </div>
      </div>

      <div className="container" style={{ paddingTop: "1.6rem" }}>
        <div className="shimmer" style={{ width: 160, height: 16, borderRadius: 6, marginBottom: "1.35rem" }} />
        <div className="ref-listing-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="shimmer-card">
              <div className="shimmer shimmer-card__media" />
              <div className="shimmer-card__meta">
                <div className="shimmer shimmer-line shimmer-line--title" />
                <div className="shimmer shimmer-line shimmer-line--price" />
                <div className="shimmer shimmer-line shimmer-line--desc" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CheckoutShimmerSkeleton() {
  return (
    <div
      className="shimmer-page"
      aria-busy="true"
      aria-label="Loading checkout"
    >
      <div className="storefront-main">
        <div className="container">
          <div className="shimmer" style={{ width: 150, height: 26, borderRadius: 8, marginBottom: "0.55rem" }} />
          <div className="shimmer" style={{ width: 210, height: 14, borderRadius: 6, marginBottom: "1.35rem" }} />
          <div className="checkout-grid">
            <div className="surface-card" style={{ display: "grid", gap: "0.9rem" }}>
              <div className="shimmer" style={{ width: "52%", height: 20, borderRadius: 6 }} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.65rem" }}>
                <div className="shimmer" style={{ height: 76, borderRadius: 13 }} />
                <div className="shimmer" style={{ height: 76, borderRadius: 13 }} />
              </div>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} style={{ display: "grid", gap: "0.35rem" }}>
                  <div className="shimmer" style={{ width: 96, height: 13, borderRadius: 5 }} />
                  <div className="shimmer" style={{ width: "100%", height: 44, borderRadius: 11 }} />
                </div>
              ))}
              <div className="shimmer" style={{ width: "100%", height: 48, borderRadius: 14 }} />
            </div>
            <div className="surface-card" style={{ display: "grid", gap: "0.85rem" }}>
              <div className="shimmer" style={{ width: 120, height: 18, borderRadius: 6 }} />
              <div style={{ display: "flex", gap: "0.85rem", alignItems: "center" }}>
                <div className="shimmer" style={{ width: 60, height: 60, borderRadius: 12, flex: "none" }} />
                <div style={{ flex: 1, display: "grid", gap: "0.38rem" }}>
                  <div className="shimmer" style={{ width: "80%", height: 14, borderRadius: 5 }} />
                  <div className="shimmer" style={{ width: "50%", height: 12, borderRadius: 5 }} />
                </div>
              </div>
              <div className="shimmer" style={{ width: "100%", height: 22, borderRadius: 6 }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
