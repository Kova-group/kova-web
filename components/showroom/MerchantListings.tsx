import Link from "next/link";

import {
  getMerchantCategoryPosts,
  getMerchantListings,
  getMerchantPosts,
  getStorefrontCategoryListings,
  merchantPostCategory,
  type MerchantPost,
  type ResolvedMerchantShare,
} from "@/lib/share/data";
import { showroomCategoryPath, showroomPath, showroomSearchPath, type ShowroomQuery } from "@/lib/share/navigation";
import { merchantSubdomainUsername } from "@/lib/share/subdomains";
import { Icon } from "./Icons";
import { ListingImage } from "./ListingImage";
import { ListingShelf } from "./ListingShelf";
import { VideoProductPreview } from "./VideoProductPreview";
import styles from "./Showroom.module.css";

const MAX_SINGLE_CATEGORY_EXTRA_PAGES = 5;

function normalizeCategoryKey(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export async function MerchantListings({ merchant, query, view = "showroom", category, basePath, username }: {
  merchant: ResolvedMerchantShare;
  query: ShowroomQuery;
  view?: "showroom" | "search" | "category";
  category?: string | null;
  basePath?: "/";
  username?: string | null;
}) {
  const storefrontUsername = merchantSubdomainUsername(username ?? merchant.username);
  const fetchShowroomPage = (page: number) =>
    storefrontUsername
      ? getMerchantListings(storefrontUsername, page, query.q)
      : getMerchantPosts(merchant.id, page, query.q);
  const result = category
    ? storefrontUsername
      ? await getStorefrontCategoryListings(storefrontUsername, category, query.page, query.q)
      : await getMerchantCategoryPosts(merchant.id, category, query.page, query.q)
    : await fetchShowroomPage(query.page);
  const showroomHref = showroomPath(merchant.kind, merchant.id, undefined, basePath);
  const makePagePath = (page: number, pathBase?: "/") => view === "search"
    ? showroomSearchPath(merchant.kind, merchant.id, { ...query, page }, category, pathBase)
    : category
      ? showroomCategoryPath(merchant.kind, merchant.id, category, page, pathBase)
      : showroomPath(merchant.kind, merchant.id, { ...query, page }, pathBase);
  const pagePath = (page: number) => makePagePath(page, basePath);
  // Keep the merchant ID in detail return context, even on short subdomain URLs.
  const returnPath = makePagePath(query.page);
  if (result.status !== "ok") {
    return <div className={styles.emptyState}><h2>We couldn’t load {category ? "this category" : "the listings"}.</h2><p>Please try again in a moment.</p><a href={pagePath(query.page)} className={styles.secondaryButton}>Try again</a></div>;
  }

  const groups = new Map<string, { label: string; posts: MerchantPost[] }>();
  for (const post of result.posts) {
    const label = merchantPostCategory(post);
    const key = normalizeCategoryKey(label);
    const existing = groups.get(key);
    if (existing) existing.posts.push(post);
    else groups.set(key, { label, posts: [post] });
  }

  let isSingleCategory = view === "showroom" && groups.size === 1;
  let singleCategoryPosts: MerchantPost[] = result.posts;
  let showPagination = query.page > 1 || result.hasNext;

  // Confirm single-category status across remaining pages on page 1 so we display
  // every product in one responsive grid without hiding items behind pagination
  // or misclassifying a multi-category vendor whose first 20 items share a category.
  if (isSingleCategory && query.page === 1 && result.hasNext) {
    const onlyCategoryKey = Array.from(groups.keys())[0];
    const seenIds = new Set(result.posts.map((post) => post.id));
    const collected = [...result.posts];
    let confirmedAllSingleCategory = false;

    for (let nextPage = 2; nextPage <= 1 + MAX_SINGLE_CATEGORY_EXTRA_PAGES; nextPage += 1) {
      const nextResult = await fetchShowroomPage(nextPage);
      if (nextResult.status !== "ok") break;

      let foundAnotherCategory = false;
      for (const post of nextResult.posts) {
        if (normalizeCategoryKey(merchantPostCategory(post)) !== onlyCategoryKey) {
          foundAnotherCategory = true;
          break;
        }
        if (!seenIds.has(post.id)) {
          seenIds.add(post.id);
          collected.push(post);
        }
      }

      if (foundAnotherCategory) {
        isSingleCategory = false;
        break;
      }

      if (!nextResult.hasNext) {
        confirmedAllSingleCategory = true;
        break;
      }
    }

    if (isSingleCategory && confirmedAllSingleCategory) {
      singleCategoryPosts = collected;
      showPagination = false;
    }
  }

  const enableVideoPreview = view === "showroom";

  return (
    <>
      {query.q ? <div className={styles.searchStatus} role="status"><p>Results for <strong>“{query.q}”</strong>{category ? ` in ${category}` : ""}</p><Link href={showroomSearchPath(merchant.kind, merchant.id, undefined, category, basePath)} prefetch={false}>Clear</Link></div> : null}
      {result.posts.length === 0 ? (
        <div className={styles.emptyState}>
          <h2>{query.q ? "Nothing matched that search." : query.page > 1 ? "You’ve reached the end." : category ? "No listings in this category." : "No listings yet."}</h2>
          <p>{query.q ? "Try another name or keyword." : category ? "Check back soon or explore another category." : "There are no more listings to show right now."}</p>
          {query.page > 1 ? <Link href={pagePath(1)} prefetch={false} className={styles.secondaryButton}>Back to first page</Link> : <Link href={showroomHref} prefetch={false} className={styles.secondaryButton}>Back to showroom</Link>}
        </div>
      ) : view !== "showroom" ? (
        <div className={styles.listingGrid}>{result.posts.map((post) => <ListingCard key={post.id} post={post} returnPath={returnPath} />)}</div>
      ) : isSingleCategory ? (
        <div className={styles.listingGrid} aria-label="All products">
          {singleCategoryPosts.map((post) => (
            <ListingCard key={post.id} post={post} returnPath={returnPath} enableVideoPreview={enableVideoPreview} />
          ))}
        </div>
      ) : (
        <div className={styles.categorySections}>
          {Array.from(groups.entries()).map(([key, group]) => (
            <ListingShelf key={key} title={group.label} href={showroomCategoryPath(merchant.kind, merchant.id, group.label, 1, basePath)}>
              {group.posts.map((post) => <ListingCard key={post.id} post={post} returnPath={returnPath} enableVideoPreview={enableVideoPreview} />)}
            </ListingShelf>
          ))}
        </div>
      )}
      {showPagination ? <nav className={styles.pagination} aria-label="Listing pages">
        {query.page > 1 ? <Link href={pagePath(query.page - 1)} prefetch={false} className={styles.pageLink}><span className={styles.categoryArrow}><Icon name="arrow-left" width="15" height="15" /></span> Previous</Link> : <span />}
        <span>Page {query.page}</span>
        {result.hasNext ? <Link href={pagePath(query.page + 1)} prefetch={false} className={styles.pageLink}>Next <span className={styles.categoryArrow}><Icon name="arrow-right" width="15" height="15" /></span></Link> : <span />}
      </nav> : null}
    </>
  );
}

function ListingCard({ post, returnPath, enableVideoPreview = false }: { post: MerchantPost; returnPath: string; enableVideoPreview?: boolean }) {
  const kind = post.type === "PROPERTY" ? "property" : "product";
  const href = `${showroomPath(kind, post.id)}?from=${encodeURIComponent(returnPath)}`;
  const image = post.media.find((media) => media.type === "image");
  const video = post.media.find((media) => media.type === "video");
  const hasVideo = Boolean(video);
  return (
    <Link href={href} prefetch={false} className={styles.listingCard}>
      <div className={styles.cardMedia}>
        {enableVideoPreview && video ? (
          <VideoProductPreview videoUrl={video.url} posterUrl={image?.url ?? null} alt={post.title} />
        ) : (
          <ListingImage src={image?.url ?? null} alt={post.title} />
        )}
        {hasVideo ? <span className={styles.videoBadge}><Icon name="play" width="11" height="11" /> Video</span> : null}
        {post.type === "PRODUCT" && post.quantity !== null && post.quantity <= 0 ? <span className={styles.unavailableBadge}>Unavailable</span> : null}
      </div>
      <div className={styles.cardBody}>
        <h3>{post.title}</h3>
        {post.price ? <p className={styles.cardPrice}>{post.price}{post.period ? <span> {post.period}</span> : null}</p> : null}
        <p className={styles.cardMeta}>{post.type === "PROPERTY" ? [post.listingType, post.location].filter(Boolean).join(" · ") : [post.condition, post.location].filter(Boolean).join(" · ")}</p>
      </div>
    </Link>
  );
}
