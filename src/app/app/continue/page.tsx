import type { Metadata } from "next";
import { cookies } from "next/headers";
import { fetchListing } from "@/lib/api";
import { toProduct, toVendor } from "@/lib/adapters";
import {
  PENDING_DEEPLINK_COOKIE,
  parsePendingCookieValue,
} from "@/lib/deepLink";
import { AppContinueClient } from "@/components/AppContinueClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Continue in the Kova app",
  description:
    "Open this listing in the Kova app to chat with the seller and buy securely, or keep browsing on the web.",
  robots: { index: false, follow: false },
};

export default async function AppContinuePage({
  searchParams,
}: {
  searchParams: Promise<{ productId?: string; vendor?: string }>;
}) {
  const sp = await searchParams;
  const cookieStore = await cookies();

  const pendingCookie = parsePendingCookieValue(
    cookieStore.get(PENDING_DEEPLINK_COOKIE)?.value
  );
  const targetProductId = (sp.productId ?? "").trim() || pendingCookie?.productId || "";
  const targetVendor = (sp.vendor ?? "").trim() || pendingCookie?.vendorUsername || "";

  let product = null;
  let vendor = null;
  if (targetProductId && targetVendor) {
    const result = await fetchListing(targetVendor, targetProductId);
    if (result.ok) {
      product = toProduct(result.data.listing, result.data.merchant.id);
      vendor = toVendor(result.data.merchant);
    }
  }

  return <AppContinueClient product={product} vendor={vendor} />;
}
