import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { MerchantCategory, MerchantSearch } from "@/components/showroom/MerchantBrowse";
import { MerchantShowroom } from "@/components/showroom/MerchantShowroom";
import { PostDetail } from "@/components/showroom/PostDetail";
import { ShowroomShell } from "@/components/showroom/ShowroomShell";
import styles from "@/components/showroom/Showroom.module.css";
import {
  getStorefront,
  getStorefrontListing,
  type ResolvedMerchantShare,
  type ResolvedPostShare,
} from "@/lib/share/data";
import { buildShareMetadata } from "@/lib/share/metadata";
import { parseShowroomCategory, parseShowroomQuery, showroomSearchPath, type ShareSearchParams } from "@/lib/share/navigation";
import { MERCHANT_SUBDOMAIN_ROOT, merchantSubdomainUsername, merchantUsernameFromHost, parseMerchantSubdomainPage, type MerchantSubdomainPage } from "@/lib/share/subdomains";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

type SubdomainPageProps = {
  params: Promise<{ username: string; path?: string[] }>;
  searchParams: Promise<ShareSearchParams>;
};

type UnavailableReason = "invalid" | "not_found" | "error";

type LoadedSubdomainShare =
  | { status: "resolved"; share: ResolvedPostShare | ResolvedMerchantShare }
  | { status: "unavailable"; reason: UnavailableReason };

// Render-scoped memoisation keeps metadata + page from counting a post twice.
// Lookup and profile data are deliberately not cached across requests.
const loadSubdomainShare = cache(async (
  username: string,
  kind: "showroom" | "product" | "property" | "post",
  id: string,
): Promise<LoadedSubdomainShare> => {
  const routeUsername = merchantSubdomainUsername(username);
  const hostUsername = merchantUsernameFromHost((await headers()).get("host"));
  if (!routeUsername || routeUsername !== username || hostUsername !== routeUsername) notFound();

  if (kind === "showroom") {
    const result = await getStorefront(routeUsername);
    if (result.status !== "ok") return { status: "unavailable", reason: result.reason };
    return { status: "resolved", share: result.merchant };
  }

  const result = await getStorefrontListing(routeUsername, id, kind);
  if (result.status !== "ok") return { status: "unavailable", reason: result.reason };
  if (result.post.merchantId !== result.merchant.id) {
    return { status: "unavailable", reason: "not_found" };
  }
  return { status: "resolved", share: result.post };
});

function pageRoute(path?: string[]): MerchantSubdomainPage {
  const route = parseMerchantSubdomainPage(path);
  if (!route) notFound();
  return route;
}

function canonicalSubdomainUrl(username: string): string {
  return `https://${username}.${MERCHANT_SUBDOMAIN_ROOT}/`;
}

export async function generateMetadata({ params }: SubdomainPageProps): Promise<Metadata> {
  const { username, path } = await params;
  const route = pageRoute(path);
  const result = await loadSubdomainShare(
    username,
    route.view === "post" ? route.kind : "showroom",
    route.view === "post" ? route.id : "",
  );
  if (result.status === "unavailable") {
    return buildShareMetadata({
      status: "unavailable",
      kind: "showroom",
      id: username,
      canonicalUrl: canonicalSubdomainUrl(username),
      reason: result.reason,
    });
  }
  const share = result.share;
  const metadata = buildShareMetadata(share);
  if (route.view === "showroom" || route.view === "post" || share.entity !== "merchant") {
    return metadata;
  }
  const name = share.handle || share.eyebrow;
  const title = route.view === "search" ? `Search ${name} · Kova` : `${route.category} · ${name} · Kova`;
  return { ...metadata, title: { absolute: title } };
}

export default async function MerchantSubdomainPage({ params, searchParams }: SubdomainPageProps) {
  const { username, path } = await params;
  const route = pageRoute(path);
  const [result, paramsQuery] = await Promise.all([
    loadSubdomainShare(
      username,
      route.view === "post" ? route.kind : "showroom",
      route.view === "post" ? route.id : "",
    ),
    searchParams,
  ]);
  if (result.status === "unavailable") return <UnavailableShowroom reason={result.reason} />;
  const share = result.share;
  if (share.entity === "post") {
    return <PostDetail post={share} from={typeof paramsQuery.from === "string" ? paramsQuery.from : undefined} basePath="/" />;
  }
  if (route.view === "post") notFound();
  const query = parseShowroomQuery(paramsQuery);
  if (route.view === "search") {
    return <MerchantSearch merchant={share} query={query} category={parseShowroomCategory(paramsQuery.category)} basePath="/" username={username} />;
  }
  if (route.view === "category") return <MerchantCategory merchant={share} query={query} category={route.category} basePath="/" username={username} />;
  if (query.q) redirect(showroomSearchPath(share.kind, share.id, query, undefined, "/"));
  return <MerchantShowroom merchant={share} query={query} basePath="/" username={username} />;
}

function UnavailableShowroom({ reason }: { reason: UnavailableReason }) {
  const copy = reason === "error"
    ? { title: "We couldn’t load this showroom.", detail: "Please try again in a moment." }
    : reason === "invalid"
      ? { title: "This showroom address isn’t valid.", detail: "Check the username in the address, or ask the merchant for their Kova share link." }
      : { title: "Showroom not found.", detail: "Check the username in the address, or ask the merchant for their Kova share link." };
  return <ShowroomShell>
    <section className={`${styles.catalogue} ${styles.unavailableContent}`}>
      <div className={`${styles.emptyState} ${styles.unavailableState}`}>
        <h1>{copy.title}</h1><p>{copy.detail}</p>
        {reason === "error" ? <a href="" className={styles.secondaryButton}>Try again</a> : <a href={site.url} className={styles.secondaryButton}>Go to Kova</a>}
      </div>
    </section>
  </ShowroomShell>;
}
