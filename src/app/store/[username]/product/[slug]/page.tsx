import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { fetchListing, productCanonicalUrl } from "@/lib/api";
import { toProduct, toVendor } from "@/lib/adapters";
import {
  formatKoboAsNaira,
  formatNaira,
  formatListingTitle,
} from "@/lib/format";
import { ProductDetailClient } from "@/components/ProductDetailClient";
import { ProductDetailShimmerSkeleton } from "@/components/ShimmerSkeletons";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string; slug: string }>;
}): Promise<Metadata> {
  const { username, slug } = await params;
  const result = await fetchListing(username, slug);
  if (!result.ok) {
    return { title: "Listing unavailable", robots: { index: false, follow: false } };
  }
  const { listing, merchant } = result.data;
  const canonicalSlug = listing.slug || listing.id;
  const product = toProduct(listing, merchant.id);
  const displayTitle = formatListingTitle(product);
  const displayPrice = product.priceKobo !== undefined
    ? formatKoboAsNaira(product.priceKobo)
    : formatNaira(product.price);
  const title = `${displayTitle} · ${displayPrice} · @${merchant.username}`;
  const description = `${(listing.description ?? listing.title).slice(0, 160)} Sold by @${merchant.username} on Kova.`;
  const image = listing.thumbnail || listing.media[0] || null;
  return {
    title,
    description,
    alternates: { canonical: productCanonicalUrl(username, canonicalSlug) },
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "Kova",
      url: productCanonicalUrl(username, canonicalSlug),
      images: image ? [{ url: image, alt: displayTitle }] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ username: string; slug: string }>;
}) {
  const { username, slug } = await params;
  const result = await fetchListing(username, slug);
  if (!result.ok) notFound();
  const { listing, merchant } = result.data;

  // UUID in the URL → canonical /product/{slug} (merchant-host aware).
  if (listing.slug && slug !== listing.slug) {
    const headerList = await headers();
    const host = (headerList.get("x-forwarded-host") || headerList.get("host") || "").split(":")[0];
    const onMerchantHost = host.startsWith(`${username}.`);
    permanentRedirect(
      onMerchantHost
        ? `/product/${encodeURIComponent(listing.slug)}`
        : `/store/${encodeURIComponent(username)}/product/${encodeURIComponent(listing.slug)}`
    );
  }

  const product = toProduct(listing, merchant.id);
  const vendor = toVendor(merchant);

  return (
    <Suspense fallback={<ProductDetailShimmerSkeleton />}>
      <ProductDetailClient
        product={product}
        vendor={vendor}
        effectiveAvailable={product.effectiveAvailable}
        effectiveRemaining={product.effectiveRemaining}
        unavailableReason={
          product.effectiveAvailable ? null : "Sorry, this item is currently unavailable."
        }
        initialReviews={[]}
      />
    </Suspense>
  );
}
