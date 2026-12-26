import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ShareDetail } from "@/components/ShareDetail";
import { ViewBeacon } from "@/components/ViewBeacon";
import { MerchantCategory } from "@/components/showroom/MerchantBrowse";
import { resolveShare } from "@/lib/share/data";
import { buildShareMetadata } from "@/lib/share/metadata";
import { isMerchantShareKind, parseShowroomCategorySegment, parseShowroomQuery, type ShareSearchParams } from "@/lib/share/navigation";

export const dynamic = "force-dynamic";

type CategoryPageProps = {
  params: Promise<{ kind: string; id: string; category: string }>;
  searchParams: Promise<ShareSearchParams>;
};

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { kind, id, category: rawCategory } = await params;
  const category = parseShowroomCategorySegment(rawCategory);
  if (!isMerchantShareKind(kind) || !category) notFound();
  const share = await resolveShare(kind, id);
  const metadata = buildShareMetadata(share);
  return share.status === "ok" ? { ...metadata, title: { absolute: `${category} · ${share.handle || share.eyebrow} · Kova` } } : metadata;
}

export default async function ShowroomCategoryPage({ params, searchParams }: CategoryPageProps) {
  const { kind, id, category: rawCategory } = await params;
  const category = parseShowroomCategorySegment(rawCategory);
  if (!isMerchantShareKind(kind) || !category) notFound();
  const [share, query] = await Promise.all([resolveShare(kind, id), searchParams]);
  if (share.status !== "ok") return <ShareDetail share={share} />;
  if (share.entity !== "merchant") notFound();
  return (
    <>
      <ViewBeacon name="storefront_view" merchantId={share.id} />
      <MerchantCategory merchant={share} category={category} query={parseShowroomQuery(query)} username={share.username} />
    </>
  );
}
