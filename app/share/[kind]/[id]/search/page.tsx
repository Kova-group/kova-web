import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ShareDetail } from "@/components/ShareDetail";
import { ViewBeacon } from "@/components/ViewBeacon";
import { MerchantSearch } from "@/components/showroom/MerchantBrowse";
import { resolveShare } from "@/lib/share/data";
import { buildShareMetadata } from "@/lib/share/metadata";
import { isMerchantShareKind, parseShowroomCategory, parseShowroomQuery, type ShareSearchParams } from "@/lib/share/navigation";

export const dynamic = "force-dynamic";

type SearchPageProps = {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<ShareSearchParams>;
};

export async function generateMetadata({ params }: SearchPageProps): Promise<Metadata> {
  const { kind, id } = await params;
  if (!isMerchantShareKind(kind)) notFound();
  const share = await resolveShare(kind, id);
  const metadata = buildShareMetadata(share);
  return share.status === "ok" ? { ...metadata, title: { absolute: `Search ${share.handle || share.eyebrow} · Kova` } } : metadata;
}

export default async function ShowroomSearchPage({ params, searchParams }: SearchPageProps) {
  const { kind, id } = await params;
  if (!isMerchantShareKind(kind)) notFound();
  const [share, query] = await Promise.all([resolveShare(kind, id), searchParams]);
  if (share.status !== "ok") return <ShareDetail share={share} />;
  if (share.entity !== "merchant") notFound();
  return (
    <>
      <ViewBeacon name="storefront_view" merchantId={share.id} />
      <MerchantSearch merchant={share} query={parseShowroomQuery(query)} category={parseShowroomCategory(query.category)} username={share.username} />
    </>
  );
}
