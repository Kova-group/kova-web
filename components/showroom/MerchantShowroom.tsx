import Link from "next/link";
import { Suspense } from "react";

import { ShareAppLinks } from "@/components/ShareAppLinks";
import type { ResolvedMerchantShare } from "@/lib/share/data";
import { showroomSearchPath, type ShowroomQuery } from "@/lib/share/navigation";
import { AppHandoff } from "./AppHandoff";
import { Icon } from "./Icons";
import { ListingImage } from "./ListingImage";
import { MerchantListings } from "./MerchantListings";
import { RatingSummary, ReviewsSection } from "./ReviewsSection";
import { ShowroomShell } from "./ShowroomShell";
import { ListingsSkeleton } from "./LoadingSkeletons";
import styles from "./Showroom.module.css";

export function MerchantShowroom({ merchant, query, basePath, username }: { merchant: ResolvedMerchantShare; query: ShowroomQuery; basePath?: "/"; username?: string | null }) {
  const displayName = merchant.handle || merchant.title;
  const initials = merchant.title.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const badge = merchant.isVerified ? "/brand/verified-blue.svg" : null;

  return (
    <ShowroomShell name={displayName}>
      <ShareAppLinks appUrl={merchant.appUrl} />
      <section className={styles.profile} aria-labelledby="showroom-name">
        <div className={styles.profileTools}>
          <Link href={showroomSearchPath(merchant.kind, merchant.id, undefined, undefined, basePath)} prefetch={false} className={styles.iconLink} aria-label={`Search ${displayName}`}><Icon name="search" width="23" height="23" /></Link>
        </div>
        <div className={styles.avatar}>
          <ListingImage src={merchant.image?.url ?? null} alt={merchant.title} avatar initials={initials} eager />
          {badge ? <img className={styles.verifiedBadge} src={badge} alt="Verified merchant" width="25" height="25" /> : null}
        </div>
        <h1 id="showroom-name" className={styles.profileName}>{displayName}</h1>
        <p className={styles.profileCategory}>{merchant.category || merchant.eyebrow}</p>
        {merchant.ratingCount !== null && merchant.ratingCount > 0 && merchant.ratingAvg !== null ? (
          <RatingSummary average={merchant.ratingAvg} count={merchant.ratingCount} theme="showroom" />
        ) : null}
      </section>

      <section className={styles.catalogue} aria-label="Showroom listings">
        <Suspense key={query.page} fallback={<ListingsSkeleton />}>
          <MerchantListings merchant={merchant} query={query} basePath={basePath} username={username ?? merchant.username} />
        </Suspense>
      </section>
      <ReviewsSection reviews={merchant.reviews} appUrl={merchant.appUrl} kindLabel="merchant" theme="showroom" merchantId={merchant.id} surface="showroom" />
      <div className={styles.handoffWrap}><AppHandoff appUrl={merchant.appUrl} merchantId={merchant.id} surface="showroom" /></div>
    </ShowroomShell>
  );
}
