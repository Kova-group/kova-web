export interface PublicMerchantDTO {
  id: string;
  displayName: string;
  username: string;
  profilePicture: string | null;
  category: string | null;
  rating: number | null;
  ratingCount: number;
  followerCount: number;
  dealsCount: number;
  isVerified: boolean;
  verificationTier?: "BASIC" | "STANDARD" | "GOLD" | null;
  listingsCount: number;
}

export interface PublicFeeBreakdownDTO {
  subtotalKobo: number;
  platformFeeKobo: number;
  totalPayableKobo: number;
  ratePercent: number;
  currency: "NGN";
}

export type ListingDetailsDTO =
  | { kind: "PRODUCT"; name: string; price: number; platformFee?: number; displayPrice?: number; platformFeeRatePercent?: number; condition: string; quantity: number | null }
  | {
      kind: "PROPERTY";
      name: string;
      rent: number;
      rentForTwo: number | null;
      duration: string | null;
      amenities: string[];
      type: string;
      agentFee: number;
      agentFeeBreakdown?: PublicFeeBreakdownDTO;
      inspectionFee: number;
      inspectionFeeBreakdown?: PublicFeeBreakdownDTO;
      cautionFee: number | null;
    };

export interface PublicListingDTO {
  id: string;
  slug: string | null;
  type: "PRODUCT" | "PROPERTY";
  title: string;
  description: string | null;
  thumbnail: string | null;
  media: string[];
  category: string | null;
  location: string | null;
  details: ListingDetailsDTO;
  createdAt: string;
}

export interface ListingsPageDTO {
  data: PublicListingDTO[];
  page: number;
  limit: number;
  hasNext: boolean;
  total: number;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number };

function apiBaseUrl(): string {
  const base =
    process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000/api/v1";
  return base.replace(/\/+$/, "");
}

async function getJson<T>(path: string): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${apiBaseUrl()}${path}`, {
      next: { revalidate: 60 },
      headers: { accept: "application/json" },
    });
    if (!res.ok) return { ok: false, status: res.status };
    const json = (await res.json()) as { success: boolean; data: T };
    if (!json.success) return { ok: false, status: res.status };
    return { ok: true, data: json.data };
  } catch {
    return { ok: false, status: 0 };
  }
}

export function fetchStorefront(username: string): Promise<ApiResult<PublicMerchantDTO>> {
  return getJson<PublicMerchantDTO>(`/public/storefronts/${encodeURIComponent(username)}`);
}

export function fetchListings(
  username: string,
  args: { page?: number; limit?: number; q?: string } = {}
): Promise<ApiResult<ListingsPageDTO>> {
  const params = new URLSearchParams();
  if (args.page) params.set("page", String(args.page));
  if (args.limit) params.set("limit", String(args.limit));
  if (args.q) params.set("q", args.q);
  const qs = params.toString();
  return getJson<ListingsPageDTO>(
    `/public/storefronts/${encodeURIComponent(username)}/listings${qs ? `?${qs}` : ""}`
  );
}

export function fetchListing(
  username: string,
  slugOrId: string
): Promise<ApiResult<{ listing: PublicListingDTO; merchant: PublicMerchantDTO }>> {
  return getJson(`/public/storefronts/${encodeURIComponent(username)}/listings/${encodeURIComponent(slugOrId)}`);
}

export function rootDomain(): string {
  return (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "kovadml.com").replace(/^www\./, "");
}

export function merchantOrigin(username: string): string {
  const root = rootDomain();
  if (root === "localhost" || root.includes(":")) return `http://${username}.${root}`;
  return `https://${username}.${root}`;
}

export function productCanonicalUrl(username: string, slugOrId: string): string {
  return `${merchantOrigin(username)}/product/${encodeURIComponent(slugOrId)}`;
}
