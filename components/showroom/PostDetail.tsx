import { ShareAppLinks } from "@/components/ShareAppLinks";
import type { ResolvedPostShare } from "@/lib/share/data";
import { showroomPath, showroomReturnPath } from "@/lib/share/navigation";
import { AppHandoff } from "./AppHandoff";
import { MediaGallery } from "./MediaGallery";
import { PriceBreakdown } from "./PriceBreakdown";
import { ShareButton } from "./ShareButton";
import { ShowroomShell } from "./ShowroomShell";
import { CaptureButton } from "./CaptureButton";
import { RatingSummary, ReviewsSection } from "./ReviewsSection";
import styles from "./Showroom.module.css";

export function PostDetail({ post, from, basePath }: { post: ResolvedPostShare; from?: string; basePath?: "/" }) {
  const backHref = showroomReturnPath(from, post.merchantId, basePath) ?? (post.merchantId ? showroomPath(post.postType === "PROPERTY" ? "agent" : "seller", post.merchantId, undefined, basePath) : "/");
  const backLabel = backHref.includes("/search/") ? "Back to search" : backHref.includes("/category/") ? "Back to category" : post.merchantId ? "Back to showroom" : "Back to Kova";
  const isProduct = post.postType === "PRODUCT";
  const stockKnown = isProduct && post.quantity !== null;
  const unavailable = stockKnown && post.quantity! <= 0;
  return (
    <ShowroomShell backHref={backHref} backLabel={backLabel}>
      <ShareAppLinks appUrl={post.appUrl} />
      <article className={styles.detailLayout} data-capture-post={post.id}>
        <MediaGallery key={post.id} media={post.media} title={post.title} />
        <div className={styles.detailSheet}>
          <div className={styles.detailTopline}>
            <span className={styles.categoryPill}>{post.category || post.eyebrow}</span>
            <ShareButton url={post.canonicalUrl} title={post.title} merchantId={post.merchantId} postId={post.id} surface="post_detail" />
          </div>
          <h1 className={styles.detailTitle}>{post.title}</h1>
          {post.price ? <p className={styles.detailPrice}>{post.price}</p> : null}
          <PriceBreakdown breakdown={post.priceBreakdown} />
          {post.ratingCount !== null && post.ratingCount > 0 && post.ratingAvg !== null ? (
            <RatingSummary average={post.ratingAvg} count={post.ratingCount} theme="showroom" />
          ) : null}
          {post.location || post.listingType ? <p className={styles.detailLocation}>{[post.listingType, post.location].filter(Boolean).join(" · ")}</p> : null}
          {unavailable ? <p className={styles.stockNotice}>This item is currently unavailable.</p> : null}
          {post.description ? <section className={styles.detailSection}><h2>About this listing</h2><p className={styles.description}>{post.description}</p></section> : null}
          {isProduct && (post.condition || stockKnown) ? <dl className={styles.infoGrid}>
            {post.condition ? <div><dt>Condition</dt><dd>{post.condition}</dd></div> : null}
            {stockKnown ? <div><dt>Availability</dt><dd>{unavailable ? "Unavailable" : `${post.quantity} available`}</dd></div> : null}
          </dl> : null}
          {!isProduct && post.fees.length > 0 ? <section className={styles.detailSection}><h2>Fees at a glance</h2><dl className={`${styles.infoGrid} ${styles.feeGrid}`}>{post.fees.map((fee) => <div key={fee.label}><dt>{fee.label}</dt><dd>{fee.value}</dd></div>)}</dl></section> : null}
          {!isProduct && post.rentForTwo ? <p className={styles.twoYearRent}><span>Rent for two</span><strong>{post.rentForTwo}</strong></p> : null}
          {post.amenities.length > 0 ? <section className={styles.detailSection}><h2>Amenities</h2><ul className={styles.amenities}>{post.amenities.map((amenity, index) => <li key={`${amenity}-${index}`}>{amenity}</li>)}</ul></section> : null}
          <ReviewsSection reviews={post.reviews} appUrl={post.appUrl} kindLabel={post.postType === "PROPERTY" ? "listing" : "product"} theme="showroom" merchantId={post.merchantId} postId={post.id} surface="post_detail" />
          <div className={styles.detailCapture}><CaptureButton key={post.id} post={post} /></div>
          <AppHandoff appUrl={post.appUrl} compact merchantId={post.merchantId} postId={post.id} surface="post_detail" />
        </div>
      </article>
    </ShowroomShell>
  );
}
