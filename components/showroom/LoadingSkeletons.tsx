import { ShowroomShell } from "./ShowroomShell";
import styles from "./Showroom.module.css";

function Line({ size = "body" }: { size?: "body" | "short" | "title" | "price" }) {
  const sizes = {
    body: styles.loadingLine,
    short: styles.loadingLineShort,
    title: styles.loadingLineTitle,
    price: styles.loadingLinePrice,
  };
  return <div className={`${styles.skeleton} ${sizes[size]}`} />;
}

function CardPlaceholders() {
  return Array.from({ length: 4 }, (_, index) => (
    <div key={index} className={styles.listingCard}>
      <div className={`${styles.cardMedia} ${styles.skeleton}`} />
      <div className={styles.cardBody}>
        <Line />
        <Line size="short" />
        <Line />
      </div>
    </div>
  ));
}

function ListingPlaceholders({ grid = false }: { grid?: boolean }) {
  return grid ? <div className={styles.listingGrid}><CardPlaceholders /></div> : (
    <div className={styles.categorySections}>
      {[0, 1].map((row) => (
        <div key={row} className={styles.categorySection}>
          <div className={`${styles.categoryHeader} ${styles.categoryLink}`}>
            <Line size="short" /><span className={`${styles.categoryArrow} ${styles.skeleton}`} />
          </div>
          <div className={styles.shelf}><CardPlaceholders /></div>
        </div>
      ))}
    </div>
  );
}

function SearchStatusPlaceholder() {
  return <div className={`${styles.searchStatus} ${styles.loadingSearchStatus}`}><Line /><Line size="short" /></div>;
}

export function ListingsSkeleton({ search = false, searchStatus = false }: { search?: boolean; searchStatus?: boolean }) {
  return (
    <div role="status" aria-label="Loading listings" aria-busy="true" data-loading-listings={search ? "grid" : "shelves"}>
      <span className={styles.srOnly}>Loading listings</span>
      <div aria-hidden="true">
        {searchStatus ? <SearchStatusPlaceholder /> : null}
        <ListingPlaceholders grid={search} />
      </div>
    </div>
  );
}

function MerchantPageSkeleton() {
  return (
    <ShowroomShell profilePage>
      <div role="status" aria-label="Loading showroom" aria-busy="true" data-loading-screen="showroom">
        <span className={styles.srOnly}>Loading showroom</span>
        <div aria-hidden="true">
          <div className={styles.profile}>
            <div className={styles.profileTools}><span className={styles.iconLink}><span className={`${styles.loadingSearchIcon} ${styles.skeleton}`} /></span></div>
            <div className={styles.avatar}>
              <div className={`${styles.avatarImage} ${styles.skeleton}`} />
              <span className={`${styles.verifiedBadge} ${styles.loadingBadge} ${styles.skeleton}`} />
            </div>
            <div className={`${styles.profileName} ${styles.loadingProfileName} ${styles.skeleton}`} />
            <div className={`${styles.profileCategory} ${styles.loadingProfileCategory} ${styles.skeleton}`} />
          </div>
          <div className={styles.catalogue}><ListingPlaceholders /></div>
          <div className={styles.handoffWrap}>
            <div className={styles.appBanner}>
              <div className={styles.loadingHandoffCopy}><Line /><Line size="short" /></div>
              <div className={`${styles.loadingHandoffButton} ${styles.skeleton}`} />
            </div>
          </div>
        </div>
      </div>
    </ShowroomShell>
  );
}

export function MerchantBrowseSkeleton({ search = false }: { search?: boolean }) {
  return (
    <ShowroomShell pendingBack backIconOnly={search} searchPage={search} headerContent={search ? (
      <div className={`${styles.pageSearchForm} ${styles.skeleton}`} aria-hidden="true" />
    ) : <div className={styles.browseTools} aria-hidden="true">
      <span className={`${styles.loadingMerchant} ${styles.skeleton}`} />
      <span className={styles.iconLink}><span className={`${styles.loadingSearchIcon} ${styles.skeleton}`} /></span>
    </div>}>
      <div className={`${styles.catalogue} ${search ? styles.searchContent : styles.browseContent}`} role="status" aria-label={search ? "Loading search" : "Loading category"} aria-busy="true" data-loading-screen={search ? "search" : "category"}>
        <span className={styles.srOnly}>{search ? "Loading search" : "Loading category"}</span>
        <div aria-hidden="true">
          {search ? <SearchStatusPlaceholder /> : <div className={styles.browseHeading}>
            <div className={`${styles.browseTitle} ${styles.loadingBrowseTitle} ${styles.skeleton}`} />
            <p className={`${styles.loadingBrowseSubtitle} ${styles.skeleton}`} />
          </div>}
          <ListingPlaceholders grid />
        </div>
      </div>
    </ShowroomShell>
  );
}

function PostPageSkeleton({ property }: { property: boolean }) {
  return (
    <ShowroomShell pendingBack>
      <div role="status" aria-label="Loading listing details" aria-busy="true" data-loading-screen="post">
        <span className={styles.srOnly}>Loading listing details</span>
        <div className={styles.detailLayout} aria-hidden="true">
          <div className={styles.gallery}>
            <div className={`${styles.mediaStage} ${styles.skeleton}`} />
            <div className={styles.galleryNavigation}>
              <span className={`${styles.categoryArrow} ${styles.skeleton}`} />
              <span className={`${styles.loadingMediaCount} ${styles.skeleton}`} />
              <span className={`${styles.categoryArrow} ${styles.skeleton}`} />
            </div>
            <div className={styles.thumbnails}>
              {[0, 1, 2].map((index) => (
                <div key={index} className={`${styles.thumbnail} ${styles.skeleton}`} />
              ))}
            </div>
          </div>
          <div className={styles.detailSheet}>
            <div className={styles.detailTopline}>
              <span className={`${styles.loadingPill} ${styles.skeleton}`} />
              <span className={`${styles.loadingShare} ${styles.skeleton}`} />
            </div>
            <div className={styles.detailTitle}><Line size="title" /></div>
            <div className={styles.detailPrice}><Line size="price" /></div>
            <div className={styles.detailLocation}><Line size="short" /></div>
            <div className={styles.detailSection}>
              <div className={styles.loadingSectionLabel}><Line size="short" /></div>
              <Line /><Line /><Line size="short" />
            </div>
            {property ? <div className={styles.detailSection}>
              <div className={styles.loadingSectionLabel}><Line size="short" /></div>
              <div className={`${styles.infoGrid} ${styles.feeGrid}`}>
                {[0, 1, 2].map((index) => <div key={index}><Line size="short" /><Line /></div>)}
              </div>
            </div> : <div className={styles.infoGrid}>
              {[0, 1].map((index) => (
                <div key={index}><Line size="short" /><Line /></div>
              ))}
            </div>}
            <div className={styles.detailCapture}><div className={`${styles.loadingCapture} ${styles.skeleton}`} /></div>
            <div className={styles.appCompact}>
              <Line /><Line size="short" />
              <div className={`${styles.skeleton} ${styles.loadingButton}`} />
            </div>
          </div>
        </div>
      </div>
    </ShowroomShell>
  );
}

export function SharePageSkeleton({ kind, view }: { kind: string; view?: "search" | "category" }) {
  if (view) return <MerchantBrowseSkeleton search={view === "search"} />;
  if (kind === "product" || kind === "property" || kind === "post") {
    return <PostPageSkeleton property={kind === "property"} />;
  }
  if (["seller", "agent", "showroom", "invite"].includes(kind)) {
    return <MerchantPageSkeleton />;
  }
  return (
    <ShowroomShell>
      <div className={styles.catalogue} role="status" aria-label="Loading Kova link">
        <span className={styles.srOnly}>Loading Kova link</span>
        <div className={styles.loadingSection} aria-hidden="true"><Line size="title" /><Line /></div>
      </div>
    </ShowroomShell>
  );
}
