import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { fetchListings, fetchStorefront, merchantOrigin } from "@/lib/api";
import { toProduct, toVendor } from "@/lib/adapters";
import { StorefrontClient } from "@/components/StorefrontClient";
import { ShowroomShimmerSkeleton } from "@/components/ShimmerSkeletons";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const result = await fetchStorefront(username);
  if (!result.ok) {
    return { title: "Storefront unavailable", robots: { index: false, follow: false } };
  }
  const merchant = result.data;
  const title = `${merchant.displayName} (@${merchant.username}) · Kova`;
  const description = `Browse listings from ${merchant.displayName} on Kova.`;
  return {
    title,
    description,
    alternates: { canonical: `${merchantOrigin(username)}/` },
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "Kova",
      url: `${merchantOrigin(username)}/`,
      images: merchant.profilePicture ? [{ url: merchant.profilePicture, alt: merchant.displayName }] : undefined,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function VendorStorefrontPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const merchantResult = await fetchStorefront(username);
  if (!merchantResult.ok) notFound();
  const merchant = merchantResult.data;

  const listingsResult = await fetchListings(username, { page: 1, limit: 50 });
  const listings = listingsResult.ok ? listingsResult.data.data : [];

  const vendor = toVendor(merchant);
  const products = listings.map((l) => toProduct(l, merchant.id));

  return (
    <Suspense fallback={<ShowroomShimmerSkeleton />}>
      <StorefrontClient vendor={vendor} products={products} basePath={`/store/${encodeURIComponent(username)}`} />
    </Suspense>
  );
}
