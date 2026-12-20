"use client";

import { trackWebEvent } from "@/lib/analytics";
import type { ShareReviewsResult } from "@/lib/share/data";
import styles from "./Showroom.module.css";

function Stars({ value, size }: { value: number; size: number }) {
  const filled = Math.round(Math.min(5, Math.max(0, value)));
  return (
    <span aria-hidden="true" style={{ display: "inline-flex", gap: 2 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill={i <= filled ? "#e8a33d" : "none"}
          stroke="#e8a33d"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path d="M12 2.5l2.95 6.36 6.97.8-5.18 4.73 1.36 6.87L12 17.77l-6.1 3.49 1.36-6.87-5.18-4.73 6.97-.8L12 2.5z" />
        </svg>
      ))}
    </span>
  );
}

function initialsFor(name: string): string {
  return (
    name
      .split(/\s+/)
      .map((part) => part.trim())
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "K"
  );
}

export function RatingSummary({
  average,
  count,
  theme,
}: {
  average: number | null;
  count: number | null;
  theme: "showroom" | "share";
}) {
  if (average === null || count === null || count <= 0) return null;
  const label = `Rated ${average.toFixed(1)} out of 5 from ${count} review${count === 1 ? "" : "s"}`;
  return (
    <span className={theme === "showroom" ? styles.ratingSummary : "share-rating-summary"} role="img" aria-label={label}>
      <Stars value={average} size={16} />
      <strong>{average.toFixed(1)}</strong>
      <span>
        ({count} review{count === 1 ? "" : "s"})
      </span>
    </span>
  );
}

export function ReviewsSection({
  reviews,
  appUrl,
  kindLabel,
  theme,
  merchantId,
  postId,
  surface,
}: {
  reviews: ShareReviewsResult;
  appUrl: string;
  kindLabel: string;
  theme: "showroom" | "share";
  merchantId?: string | null;
  postId?: string | null;
  surface?: string;
}) {
  // Fetch failures render nothing: an error must never masquerade as
  // "no reviews yet".
  if (reviews.status === "error") return null;

  const currentSurface = surface ?? (theme === "showroom" ? "showroom" : "share_detail");
  const trackHandoffLink = (action: "rate" | "report") => {
    trackWebEvent({
      name: "app_handoff_click",
      merchantId,
      postId,
      metadata: { surface: currentSurface, target: "app_link", action },
    });
  };

  const cls = (showroom: string, share: string) => (theme === "showroom" ? styles[showroom] : share);
  const headingId = theme === "showroom" ? "showroom-reviews-title" : "share-reviews-title";

  return (
    <section className={cls("reviewsSection", "share-reviews")} aria-labelledby={headingId}>
      <h2 id={headingId}>Reviews</h2>
      {reviews.count > 0 && reviews.average !== null ? (
        <p className={cls("reviewsSummary", "share-reviews__summary")} role="img" aria-label={`Rated ${reviews.average.toFixed(1)} out of 5 from ${reviews.count} reviews`}>
          <Stars value={reviews.average} size={18} />
          <strong>{reviews.average.toFixed(1)}</strong>
          <span>
            · {reviews.count} review{reviews.count === 1 ? "" : "s"}
          </span>
        </p>
      ) : null}
      {reviews.reviews.length === 0 ? (
        <p className={cls("reviewsEmpty", "share-reviews__empty")}>No reviews yet.</p>
      ) : (
        <ul className={cls("reviewsList", "share-reviews__list")}>
          {reviews.reviews.map((review, index) => (
            <li key={`${review.reviewerName}-${index}`} className={cls("reviewItem", "share-review")}>
              {review.avatarUrl ? (
                // Avatar URLs are host-validated in lib/share/data.ts.
                <img src={review.avatarUrl} alt="" className={cls("reviewAvatar", "share-review__avatar")} loading="lazy" />
              ) : (
                <span aria-hidden="true" className={cls("reviewInitials", "share-review__initials")}>
                  {initialsFor(review.reviewerName)}
                </span>
              )}
              <div className={cls("reviewBody", "share-review__body")}>
                <div className={cls("reviewHead", "share-review__head")}>
                  <span className={cls("reviewName", "share-review__name")}>{review.reviewerName}</span>
                  <Stars value={review.rating} size={13} />
                  {review.dateLabel ? <span className={cls("reviewDate", "share-review__date")}>{review.dateLabel}</span> : null}
                </div>
                {review.comment ? <p className={cls("reviewComment", "share-review__comment")}>{review.comment}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className={cls("reviewsFooter", "share-reviews__footer")}>
        <a href={appUrl} onClick={() => trackHandoffLink("rate")}>Rate this {kindLabel} in the Kova app</a>
        <a href={appUrl} onClick={() => trackHandoffLink("report")}>Report this {kindLabel} in the Kova app</a>
      </div>
    </section>
  );
}
