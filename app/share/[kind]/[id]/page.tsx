import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ShareDetail } from "@/components/ShareDetail";
import { ViewBeacon } from "@/components/ViewBeacon";
import { resolveShare } from "@/lib/share/data";
import { buildShareMetadata } from "@/lib/share/metadata";
import { parseShowroomQuery, showroomSearchPath, type ShareSearchParams } from "@/lib/share/navigation";
import { MerchantShowroom } from "@/components/showroom/MerchantShowroom";
import { PostDetail } from "@/components/showroom/PostDetail";

export const dynamic = "force-dynamic";

type SharePageProps = {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<ShareSearchParams>;
};

export async function generateMetadata({
  params,
}: SharePageProps): Promise<Metadata> {
  const { kind, id } = await params;
  return buildShareMetadata(await resolveShare(kind, id));
}

export default async function ShareDetailPage({ params, searchParams }: SharePageProps) {
  const { kind, id } = await params;
  const [share, query] = await Promise.all([resolveShare(kind, id), searchParams]);

  if (share.status === "ok") {
    if (share.entity === "merchant") {
      const showroomQuery = parseShowroomQuery(query);
      if (showroomQuery.q) redirect(showroomSearchPath(share.kind, share.id, showroomQuery));
      return (
        <>
          <ViewBeacon name="storefront_view" merchantId={share.id} />
          <MerchantShowroom merchant={share} query={showroomQuery} username={share.username} />
        </>
      );
    }
    return (
      <>
        <ViewBeacon name="product_view" merchantId={share.merchantId} postId={share.id} />
        <PostDetail post={share} from={typeof query.from === "string" ? query.from : undefined} />
      </>
    );
  }

  return <ShareDetail share={share} />;
}
