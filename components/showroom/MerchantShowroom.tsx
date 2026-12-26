import Link from "next/link";
import { Suspense } from "react";

import { ShareAppLinks } from "@/components/ShareAppLinks";
import type { ResolvedMerchantShare } from "@/lib/share/data";
import { profileShareMessage } from "@/lib/share/messages";
import { showroomSearchPath, type ShowroomQuery } from "@/lib/share/navigation";
import { AppHandoff } from "./AppHandoff";
import { Icon } from "./Icons";
import { ListingImage } from "./ListingImage";
import { MerchantListings } from "./MerchantListings";
import { ShareButton } from "./ShareButton";
import { ShowroomShell } from "./ShowroomShell";
import { ListingsSkeleton } from "./LoadingSkeletons";
import styles from "./Showroom.module.css";

export function MerchantShowroom({ merchant, query, basePath, username }: { merchant: ResolvedMerchantShare; query: ShowroomQuery; basePath?: "/"; username?: string | null }) {
  const displayName = merchant.handle || merchant.eyebrow;
  const initials = merchant.title.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const badge = merchant.isVerified ? "/brand/verified-blue.svg" : null;
  const accountRole =
    merchant.kind === "agent" ||
    merchant.eyebrow.toLowerCase() === "agent" ||
    /\b(agent|realtor|landlord|property|housing|real estate)\b/i.test(merchant.category ?? "")
      ? "agent"
      : "vendor";
  const shareMessage = profileShareMessage(accountRole);

  return (
    <ShowroomShell
      name={displayName}
      profilePage
      profileAccountRole={accountRole}
      profileUrl={merchant.canonicalUrl}
    >
      <ShareAppLinks appUrl={merchant.appUrl} />
      <section className={styles.profile} aria-labelledby="showroom-name">
        <div className={styles.profileTools}>
          <ShareButton
            url={merchant.canonicalUrl}
            title={`${displayName} on Kova`}
            text={shareMessage}
            merchantId={merchant.id}
            surface="showroom"
            iconOnly
            ariaLabel={`Share ${displayName}`}
          />
          <Link href={showroomSearchPath(merchant.kind, merchant.id, undefined, undefined, basePath)} prefetch={false} className={styles.iconLink} aria-label={`Search ${displayName}`}><Icon name="search" width="23" height="23" /></Link>
        </div>
        <div className={styles.avatar}>
          <ListingImage src={merchant.image?.url ?? null} alt={merchant.title} avatar initials={initials} eager />
          {badge ? <img className={styles.verifiedBadge} src={badge} alt="Verified merchant" width="25" height="25" /> : null}
        </div>
        <h1 id="showroom-name" className={styles.profileName}>{displayName}</h1>
        <p className={styles.profileCategory}>{merchant.category || merchant.eyebrow}</p>
      </section>

      <section className={styles.catalogue} aria-label="Showroom listings">
        <Suspense key={query.page} fallback={<ListingsSkeleton />}>
          <MerchantListings merchant={merchant} query={query} basePath={basePath} username={username ?? merchant.username} />
        </Suspense>
      </section>
      <div className={styles.handoffWrap}>
        <AppHandoff
          appUrl={merchant.appUrl}
          merchantId={merchant.id}
          surface="showroom"
          accountRole={accountRole}
        />
      </div>
    </ShowroomShell>
  );
}
