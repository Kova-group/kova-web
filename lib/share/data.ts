import { cache } from "react";

import { isSafeShareId, isShareKind, shareUrl, type ShareKind } from "@/lib/share";
import { site } from "@/lib/site";
import { merchantSubdomainUsername } from "@/lib/share/subdomains";

/**
 * Server-side retrieval for share pages, metadata and generated OG cards.
 *
 * Public storefront (username-keyed) endpoints power subdomain pages:
 *   GET /api/v1/public/storefronts/:username
 *   GET /api/v1/public/storefronts/:username/listings?page=&limit=&q=
 *   GET /api/v1/public/storefronts/:username/listings/:slugOrId
 *
 * Legacy ID-keyed endpoints remain for www share/OG pages:
 *   GET /api/v1/posts/post/:postId
 *   GET /api/v1/public/merchants/:merchantId
 *   GET /api/v1/public/merchants/:merchantId/posts
 *
 * They are public: the backend's global JWT middleware only populates the
 * viewer when a token is present. No customer or merchant token is sent.
 */

const DEFAULT_API_BASE = "https://api.kovadml.com/api/v1";
const DEFAULT_MEDIA_HOSTS = ["minio.kovadml.com"];

const API_BASE = (
  process.env.KOVA_API_BASE_URL?.trim() || DEFAULT_API_BASE
).replace(/\/+$/, "");

const mediaHosts = new Set(
  [
    ...DEFAULT_MEDIA_HOSTS,
    ...(process.env.KOVA_MEDIA_HOSTS?.split(",") ?? []),
  ]
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean),
);

const API_TIMEOUT_MS = 5000;
const MEDIA_TIMEOUT_MS = 5000;
const USER_AGENT = "KovaLinkPreview/1.0 (+https://www.kovadml.com)";

export type ShareFact = {
  label: string;
  value: string;
};

export type ShareImage = {
  url: string;
  alt: string;
  /** Avatars get a different treatment on the landing page and OG card. */
  isAvatar: boolean;
  /** Natural image dimensions when known (preserves original orientation in OG tags). */
  width?: number;
  height?: number;
};

/** Formatted buyer-facing price breakdown for PRODUCT listings. */
export type PriceBreakdown = {
  itemPrice: string;
  platformFee: string;
  total: string;
  feeRatePercent: number | null;
  hasFee: boolean;
};

type ResolvedBase = {
  status: "ok";
  kind: ShareKind;
  id: string;
  canonicalUrl: string;
  /** Absolute URL the Android app recognises, or the app's explore route. */
  appUrl: string;
  title: string;
  /** Title without the " · Kova" suffix, used by the metadata builder. */
  metaTitle: string;
  /** The user's own text, untouched except for trimming. Null when absent. */
  description: string | null;
  metaDescription: string;
  image: ShareImage | null;
  videoCount: number;
  eyebrow: string;
  facts: ShareFact[];
  /** Display price with the naira sign, e.g. "₦300,000 per year". */
  price: string | null;
  /** Price without the naira glyph, for generated OG cards. */
  priceNgn: string | null;
};

export type ResolvedPostShare = ResolvedBase & {
  entity: "post";
  postType: "PRODUCT" | "PROPERTY";
  handle: null;
  merchantId: string | null;
  merchantUsername: string | null;
  merchantAvatarUrl: string | null;
  media: ListingMedia[];
  category: string | null;
  location: string | null;
  condition: string | null;
  quantity: number | null;
  listingType: string | null;
  amenities: string[];
  fees: ShareFact[];
  rentForTwo: string | null;
  priceBreakdown: PriceBreakdown | null;
};

export type ListingMedia = { url: string; type: "image" | "video" };

export type MerchantPost = {
  id: string;
  slug: string | null;
  title: string;
  type: "PRODUCT" | "PROPERTY";
  category: string | null;
  location: string | null;
  price: string | null;
  priceBreakdown: PriceBreakdown | null;
  period: string | null;
  condition: string | null;
  quantity: number | null;
  listingType: string | null;
  media: ListingMedia[];
};

export type MerchantPostsResult =
  | { status: "ok"; posts: MerchantPost[]; page: number; hasNext: boolean }
  | { status: "error" };

export type ResolvedMerchantShare = ResolvedBase & {
  entity: "merchant";
  postType: null;
  handle: string | null;
  username: string | null;
  isVerified: boolean;
  category: string | null;
  offerSummary: string;
};

export type MerchantPreviewSnapshot = {
  listingImages: string[];
  offerSummary: string | null;
};

export type ResolvedShare = ResolvedPostShare | ResolvedMerchantShare;

export type UnavailableShare = {
  status: "unavailable";
  kind: string;
  id: string;
  canonicalUrl: string;
  reason: "invalid" | "not_found" | "error";
};

export type ShareResolution = ResolvedShare | UnavailableShare;

export type StorefrontResolution =
  | { status: "ok"; merchant: ResolvedMerchantShare }
  | { status: "unavailable"; reason: "invalid" | "not_found" | "error" };

export type StorefrontListingResolution =
  | {
      status: "ok";
      post: ResolvedPostShare;
      merchant: { id: string; username: string; isVerified: boolean };
    }
  | { status: "unavailable"; reason: "invalid" | "not_found" | "error" };

type ApiResult =
  | { kind: "ok"; body: unknown }
  | { kind: "not_found" }
  | { kind: "invalid" }
  | { kind: "error" };

type ParsedListing = {
  id: string;
  slug: string | null;
  type: "PRODUCT" | "PROPERTY";
  name: string;
  description: string | null;
  media: unknown[];
  category: string | null;
  location: string | null;
  priceKobo: number | null;
  priceBreakdown: PriceBreakdown | null;
  condition: string | null;
  quantity: number | null;
  duration: string | null;
  listingType: string | null;
  amenities: string[];
  agentFee: number | null;
  agentFeeDisplayKobo: number | null;
  cautionFee: number | null;
  inspectionFee: number | null;
  inspectionFeeDisplayKobo: number | null;
  rentForTwo: number | null;
  merchantId: string | null;
};

type ParsedMerchant = {
  id: string;
  displayName: string;
  username: string | null;
  profilePicture: unknown;
  category: string | null;
  bio: string | null;
  rating: number | null;
  postCount: number | null;
  followerCount: number | null;
  followingCount: number | null;
  dealsCount: number | null;
  isVerified: boolean;
};

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown, max = 4000): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\r\n/g, "\n").trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function oneLine(value: unknown, max = 280): string | null {
  const valueText = text(value);
  if (!valueText) return null;
  const collapsed = valueText.replace(/\s+/g, " ").trim();
  return collapsed.length > max
    ? `${collapsed.slice(0, max - 1).trimEnd()}…`
    : collapsed;
}

function numberValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function stringList(value: unknown): string[] {
  return list(value)
    .map((item) => oneLine(item, 80))
    .filter((item): item is string => item !== null);
}

function titleCase(value: string): string {
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function thousands(value: number): string {
  const digits = String(value);
  let result = "";
  for (let index = 0; index < digits.length; index += 1) {
    if (index !== 0 && (digits.length - index) % 3 === 0) result += ",";
    result += digits[index];
  }
  return result;
}

/** Mirrors Flutter's `Money.fromKobo`: amounts arrive in kobo. */
export function formatKobo(kobo: number, symbol = "₦"): string {
  const naira = Math.trunc(kobo / 100);
  const remainder = Math.abs(kobo % 100);
  const sign = kobo < 0 ? "-" : "";
  const fraction =
    remainder === 0 ? "" : `.${String(remainder).padStart(2, "0")}`;
  return `${sign}${symbol}${thousands(Math.abs(naira))}${fraction}`;
}

function durationLabel(value: string | null): string | null {
  if (!value) return null;
  const key = value.toLowerCase().replace(/[^a-z]/g, "");
  const labels: Record<string, string> = {
    monthly: "per month",
    month: "per month",
    yearly: "per year",
    annual: "per year",
    annually: "per year",
    weekly: "per week",
    week: "per week",
    daily: "per day",
    day: "per day",
  };
  return labels[key] ?? value.toLowerCase();
}

function listingLabel(value: string | null): string | null {
  if (!value) return null;
  const key = value.toLowerCase();
  if (key === "rent") return "For rent";
  if (key === "sale" || key === "sell") return "For sale";
  return titleCase(value);
}

/**
 * Restrict every server-side media fetch to hosts Kova controls. The default
 * is the production MinIO host; staging can add hosts with KOVA_MEDIA_HOSTS.
 */
export function trustedMediaUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (url.port && url.port !== "443") return null;
  if (!mediaHosts.has(url.hostname.toLowerCase())) return null;

  url.hash = "";
  return url.toString();
}

function isVideoUrl(value: string): boolean {
  const url = new URL(value);
  const path = url.pathname.toLowerCase();
  return (
    path.includes("/media/video") ||
    /\.(mp4|m4v|mov|webm|ogv|m3u8)$/.test(path)
  );
}

function listingMedia(rawMedia: unknown[]): ListingMedia[] {
  const seen = new Set<string>();
  return rawMedia.flatMap((raw): ListingMedia[] => {
    const url = trustedMediaUrl(raw);
    if (!url || seen.has(url)) return [];
    seen.add(url);
    return [{ url, type: isVideoUrl(url) ? "video" : "image" }];
  });
}

type MediaProbe = "image" | "video" | "other";

async function probeMedia(value: string): Promise<MediaProbe> {
  try {
    const response = await fetch(value, {
      method: "HEAD",
      headers: { "User-Agent": USER_AGENT, Accept: "image/*,video/*;q=0.8" },
      signal: AbortSignal.timeout(MEDIA_TIMEOUT_MS),
      next: { revalidate: 3600 },
    });

    if (!response.ok) return "other";

    const contentType = (response.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();

    if (contentType.startsWith("image/")) return "image";
    if (contentType.startsWith("video/")) return "video";
    return "other";
  } catch {
    return "other";
  }
}

async function selectMedia(rawMedia: unknown[]): Promise<{
  imageUrl: string | null;
  videoCount: number;
}> {
  const candidates: string[] = [];
  let videoCount = 0;

  for (const raw of rawMedia) {
    const url = trustedMediaUrl(raw);
    if (!url) continue;

    if (isVideoUrl(url)) {
      videoCount += 1;
      continue;
    }

    candidates.push(url);
  }

  // Probe a few candidates in parallel, then take the first trusted image in
  // the order the app shows them. A non-image or missing object is skipped.
  const checked = await Promise.all(
    candidates.slice(0, 4).map((url) => probeMedia(url)),
  );

  for (let index = 0; index < checked.length; index += 1) {
    if (checked[index] === "image") {
      return { imageUrl: candidates[index], videoCount };
    }
    if (checked[index] === "video") videoCount += 1;
  }

  return { imageUrl: null, videoCount };
}

async function selectAvatar(raw: unknown): Promise<string | null> {
  const url = trustedMediaUrl(raw);
  if (!url) return null;
  return (await probeMedia(url)) === "image" ? url : null;
}

/**
 * Minimal pure-JS header parser for PNG, JPEG, and WebP dimensions.
 * Keeps `lib/share/data.ts` dependency-free (no `sharp` import).
 */
function parseImageDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.byteLength < 24) return null;
  // PNG: signature + IHDR chunk
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    return width > 0 && height > 0 ? { width, height } : null;
  }
  // JPEG: scan SOF0/SOF1/SOF2 markers
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.byteLength) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1];
      offset += 2;
      if (marker === 0xd8 || marker === 0xd9) continue;
      if (marker === 0xda) break;
      const length = (bytes[offset] << 8) | bytes[offset + 1];
      if (length < 2 || offset + length > bytes.byteLength) break;
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
        const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
        return width > 0 && height > 0 ? { width, height } : null;
      }
      offset += length;
    }
    return null;
  }
  // WebP: RIFF....WEBP
  if (
    bytes.byteLength >= 30 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (chunk === "VP8X" && bytes.byteLength >= 30) {
      const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (chunk === "VP8L" && bytes.byteLength >= 25) {
      const bits = view.getUint32(21, true);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (chunk === "VP8 " && bytes.byteLength >= 30) {
      const width = view.getUint16(26, true) & 0x3fff;
      const height = view.getUint16(28, true) & 0x3fff;
      return width > 0 && height > 0 ? { width, height } : null;
    }
  }
  return null;
}

async function probeImageDimensions(url: string): Promise<{ width: number; height: number } | null> {
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "image/*",
        Range: "bytes=0-65535",
      },
      signal: AbortSignal.timeout(MEDIA_TIMEOUT_MS),
      next: { revalidate: 3600 },
    });
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      return null;
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (total < 65536) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
    await reader.cancel().catch(() => {});
    const merged = new Uint8Array(Math.min(total, 65536));
    let offset = 0;
    for (const chunk of chunks) {
      const remaining = merged.byteLength - offset;
      if (remaining <= 0) break;
      const slice = chunk.byteLength > remaining ? chunk.subarray(0, remaining) : chunk;
      merged.set(slice, offset);
      offset += slice.byteLength;
    }
    return parseImageDimensions(merged);
  } catch {
    return null;
  }
}

async function fetchApi(path: string, retry = true): Promise<ApiResult> {
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
      cache: "no-store",
    });

    if (response.status === 404 || response.status === 410) {
      return { kind: "not_found" };
    }
    if (response.status === 400 || response.status === 422) {
      return { kind: "invalid" };
    }
    if (!response.ok) {
      // Legacy public merchant reads are safe to retry once on a transient
      // failure. Do not retry post detail or new storefront GETs: the backend
      // counts those as views.
      if (retry && response.status >= 500 && /^\/public\/merchants(?:\/|\?)/.test(path)) {
        return fetchApi(path, false);
      }
      return { kind: "error" };
    }

    const body = await response.text();
    try {
      return { kind: "ok", body: JSON.parse(body) as unknown };
    } catch {
      return { kind: "error" };
    }
  } catch {
    if (retry && /^\/public\/merchants(?:\/|\?)/.test(path)) {
      return fetchApi(path, false);
    }
    return { kind: "error" };
  }
}

function responseData(body: unknown): Record<string, unknown> | null {
  const envelope = record(body);
  return envelope?.success === true ? record(envelope.data) : null;
}

function productPricing(details: Record<string, unknown>): {
  priceKobo: number | null;
  priceBreakdown: PriceBreakdown | null;
} {
  const itemKobo = numberValue(details.price);
  const feeKobo = numberValue(details.platformFee);
  const displayKobo = numberValue(details.displayPrice);
  const feeRatePercent = numberValue(details.platformFeeRatePercent);

  // Older responses only carried `price`. Treat that as the total and omit
  // the breakdown instead of inventing a fee.
  const priceKobo = displayKobo ?? itemKobo;
  if (displayKobo === null || feeKobo === null || itemKobo === null) {
    return { priceKobo, priceBreakdown: null };
  }

  return {
    priceKobo: displayKobo,
    priceBreakdown: {
      itemPrice: formatKobo(itemKobo),
      platformFee: formatKobo(feeKobo),
      total: formatKobo(displayKobo),
      feeRatePercent,
      hasFee: feeKobo > 0,
    },
  };
}

/**
 * The API returns optional fee breakdowns for agent and inspection fees.
 * Display the backend total only when the breakdown is complete, safe, and
 * tied to the raw fee in this payload. Older or malformed responses retain
 * their original fee rather than inventing a commission amount.
 */
function feeBreakdownTotalKobo(
  rawBreakdown: unknown,
  subtotalKobo: number | null,
): number | null {
  const breakdown = record(rawBreakdown);
  if (!breakdown || subtotalKobo === null || !Number.isSafeInteger(subtotalKobo)) {
    return null;
  }

  const subtotal = numberValue(breakdown.subtotalKobo);
  const platformFee = numberValue(breakdown.platformFeeKobo);
  const total = numberValue(breakdown.totalPayableKobo);
  if (
    breakdown.currency !== "NGN" ||
    subtotal === null ||
    platformFee === null ||
    total === null ||
    !Number.isSafeInteger(subtotal) ||
    !Number.isSafeInteger(platformFee) ||
    !Number.isSafeInteger(total) ||
    subtotal < 0 ||
    platformFee < 0 ||
    total < 0 ||
    subtotal !== subtotalKobo ||
    subtotal + platformFee !== total
  ) {
    return null;
  }

  return total;
}

function parsePost(data: Record<string, unknown> | null): ParsedListing | null {
  if (!data) return null;

  const id = oneLine(data.id, 128);
  const rawType = oneLine(data.type, 20)?.toUpperCase();
  const details = record(data.details);

  if (!id || !isSafeShareId(id) || !details) return null;
  if (rawType !== "PRODUCT" && rawType !== "PROPERTY") return null;

  const category = oneLine(data.category, 120);
  const fallbackName =
    rawType === "PROPERTY" ? "Apartment listing" : "Marketplace item";
  const name =
    oneLine(details.name, 120) ?? category ?? fallbackName;
  const pricing = rawType === "PRODUCT"
    ? productPricing(details)
    : { priceKobo: numberValue(details.rent), priceBreakdown: null };
  const agentFee = numberValue(details.agentFee);
  const inspectionFee = numberValue(details.inspectionFee);

  return {
    id,
    slug: null,
    type: rawType,
    name,
    description: text(data.description),
    media: list(data.media),
    category,
    location: oneLine(data.location, 180),
    priceKobo: pricing.priceKobo,
    priceBreakdown: pricing.priceBreakdown,
    condition: oneLine(details.condition, 40),
    quantity: numberValue(details.quantity),
    duration: oneLine(details.duration, 40),
    listingType: oneLine(details.type, 40),
    amenities: stringList(details.amenities),
    agentFee,
    agentFeeDisplayKobo: feeBreakdownTotalKobo(
      details.agentFeeBreakdown,
      agentFee,
    ),
    cautionFee: numberValue(details.cautionFee),
    inspectionFee,
    inspectionFeeDisplayKobo: feeBreakdownTotalKobo(
      details.inspectionFeeBreakdown,
      inspectionFee,
    ),
    merchantId:
      typeof data.merchantId === "string" && isSafeShareId(data.merchantId)
        ? data.merchantId
        : null,
    rentForTwo: numberValue(details.rentForTwo),
  };
}

function parsePublicListing(data: Record<string, unknown> | null): ParsedListing | null {
  if (!data) return null;

  const id = oneLine(data.id, 128);
  const rawType = oneLine(data.type, 20)?.toUpperCase();
  const details = record(data.details);

  if (!id || !isSafeShareId(id) || !details) return null;
  if (rawType !== "PRODUCT" && rawType !== "PROPERTY") return null;

  const category = oneLine(data.category, 120);
  const fallbackName =
    rawType === "PROPERTY" ? "Apartment listing" : "Marketplace item";
  const name =
    oneLine(data.title, 120) ??
    oneLine(details.name, 120) ??
    category ??
    fallbackName;
  const slug = oneLine(data.slug, 140);
  const pricing = rawType === "PRODUCT"
    ? productPricing(details)
    : { priceKobo: numberValue(details.rent), priceBreakdown: null };
  const agentFee = numberValue(details.agentFee);
  const inspectionFee = numberValue(details.inspectionFee);

  return {
    id,
    slug,
    type: rawType,
    name,
    description: text(data.description),
    media: list(data.media),
    category,
    location: oneLine(data.location, 180),
    priceKobo: pricing.priceKobo,
    priceBreakdown: pricing.priceBreakdown,
    condition: oneLine(details.condition, 40),
    quantity: numberValue(details.quantity),
    duration: oneLine(details.duration, 40),
    listingType: oneLine(details.type, 40),
    amenities: stringList(details.amenities),
    agentFee,
    agentFeeDisplayKobo: feeBreakdownTotalKobo(
      details.agentFeeBreakdown,
      agentFee,
    ),
    cautionFee: numberValue(details.cautionFee),
    inspectionFee,
    inspectionFeeDisplayKobo: feeBreakdownTotalKobo(
      details.inspectionFeeBreakdown,
      inspectionFee,
    ),
    merchantId: null,
    rentForTwo: numberValue(details.rentForTwo),
  };
}

function postFacts(post: ParsedListing): ShareFact[] {
  const facts: ShareFact[] = [];
  const push = (label: string, value: string | null) => {
    if (value) facts.push({ label, value });
  };

  push("Category", post.category);
  push("Location", post.location);
  push("Condition", post.condition ? titleCase(post.condition) : null);
  if (post.type === "PRODUCT" && post.quantity !== null) {
    push("Available", String(Math.max(0, Math.trunc(post.quantity))));
  }
  push("Listing", listingLabel(post.listingType));
  push("Rent period", post.duration ? titleCase(post.duration) : null);
  if (post.amenities.length > 0) {
    push("Amenities", post.amenities.slice(0, 6).join(", "));
  }
  if (post.agentFee !== null) {
    push("Agent fee", formatKobo(post.agentFeeDisplayKobo ?? post.agentFee));
  }
  if (post.cautionFee !== null) {
    push("Caution fee", formatKobo(post.cautionFee));
  }
  if (post.inspectionFee !== null) {
    push(
      "Inspection fee",
      formatKobo(post.inspectionFeeDisplayKobo ?? post.inspectionFee),
    );
  }

  return facts;
}

function metaDescriptionForPost(
  post: ParsedListing,
  price: string | null,
): string {
  const actual = oneLine(post.description, 220);
  if (actual) return actual;

  return (
    [
      post.name,
      price,
      post.category,
      post.location,
    ]
      .filter((part): part is string => Boolean(part))
      .join(" · ") + "."
  );
}

function unavailableReason(result: ApiResult): UnavailableShare["reason"] {
  if (result.kind === "not_found") return "not_found";
  if (result.kind === "invalid") return "invalid";
  return "error";
}

function storefrontUnavailableReason(result: ApiResult): "invalid" | "not_found" | "error" {
  if (result.kind === "not_found") return "not_found";
  if (result.kind === "invalid") return "invalid";
  return "error";
}

function unavailable(
  kind: string,
  id: string,
  canonicalUrl: string,
  reason: UnavailableShare["reason"],
): UnavailableShare {
  return { status: "unavailable", kind, id, canonicalUrl, reason };
}

function buildPostShare(
  post: ParsedListing,
  opts: {
    kind: ShareKind;
    id: string;
    canonicalUrl: string;
    appUrlId: string;
    merchantId: string | null;
    merchantUsername?: string | null;
    merchantAvatarUrl?: string | null;
    imageUrl: string | null;
    videoCount: number;
  },
): ResolvedPostShare {
  const appKind: ShareKind = post.type === "PROPERTY" ? "property" : "product";
  const appUrl = shareUrl(appKind, opts.appUrlId);

  const duration = durationLabel(post.duration);
  const price =
    post.priceKobo !== null
      ? `${formatKobo(post.priceKobo)}${duration ? ` ${duration}` : ""}`
      : null;
  const priceNgn =
    post.priceKobo !== null
      ? `${formatKobo(post.priceKobo, "NGN ")}${duration ? ` ${duration}` : ""}`
      : null;

  const merchantUsername = opts.merchantUsername?.trim() || null;
  const propertyType = post.category || post.name;
  const listingPurpose = listingLabel(post.listingType);
  const plainPrice = post.priceKobo !== null ? formatKobo(post.priceKobo) : null;

  let propertyHeading = propertyType;
  if (
    post.type === "PROPERTY" &&
    listingPurpose &&
    !/\bfor\s+(rent|sale)\b/i.test(propertyHeading)
  ) {
    const normalizedPurpose = listingPurpose
      .replace(/^For rent$/i, "for Rent")
      .replace(/^For sale$/i, "for Sale");
    propertyHeading = `${propertyHeading} ${normalizedPurpose}`;
  }

  const propertyFeeParts: string[] = [];
  if (post.agentFee !== null) {
    propertyFeeParts.push(`Agent Fee: ${formatKobo(post.agentFeeDisplayKobo ?? post.agentFee)}`);
  }
  if (post.inspectionFee !== null) {
    propertyFeeParts.push(`Inspection Fee: ${formatKobo(post.inspectionFeeDisplayKobo ?? post.inspectionFee)}`);
  }

  // Property link previews focus strictly on property type, price, and fees:
  // never include the agent's full name, username, or platform branding.
  const metaTitle =
    post.type === "PROPERTY"
      ? plainPrice
        ? `${propertyHeading} – ${plainPrice}`
        : propertyHeading
      : price
        ? `${post.name} · ${price}`
        : post.name;
  const metaDescription =
    post.type === "PROPERTY"
      ? propertyFeeParts.length > 0
        ? propertyFeeParts.join(" | ")
        : (post.location ?? oneLine(post.description, 220) ?? "")
      : metaDescriptionForPost(post, price);
  const facts = postFacts(post);

  return {
    status: "ok",
    entity: "post",
    kind: opts.kind,
    id: opts.id,
    canonicalUrl: opts.canonicalUrl,
    appUrl,
    title: post.name,
    metaTitle,
    description: post.description,
    metaDescription,
    image: opts.imageUrl
      ? {
          url: opts.imageUrl,
          alt: post.type === "PROPERTY" ? propertyHeading : `${post.name} on Kova`,
          isAvatar: false,
        }
      : null,
    videoCount: opts.videoCount,
    eyebrow:
      post.type === "PROPERTY" ? "Property listing" : "Marketplace item",
    facts,
    price,
    priceNgn,
    postType: post.type,
    handle: null,
    merchantId: opts.merchantId,
    merchantUsername: merchantUsername ? merchantUsername.replace(/^@+/, "") : null,
    merchantAvatarUrl: opts.merchantAvatarUrl ?? null,
    media: listingMedia(post.media),
    category: post.category,
    location: post.location,
    condition: post.condition ? titleCase(post.condition) : null,
    quantity: post.quantity,
    listingType: listingLabel(post.listingType),
    amenities: post.amenities,
    fees: facts.filter((fact) =>
      ["Inspection fee", "Caution fee", "Agent fee"].includes(fact.label),
    ),
    rentForTwo:
      post.rentForTwo !== null ? formatKobo(post.rentForTwo) : null,
    priceBreakdown: post.priceBreakdown,
  };
}

/**
 * Safely fetches public username and avatar URL only (never full name) for
 * listing share metadata and Capture cards.
 */
async function fetchPostOwnerPreview(
  merchantId: string | null,
): Promise<{ username: string | null; avatarUrl: string | null }> {
  if (!merchantId || !isSafeShareId(merchantId)) {
    return { username: null, avatarUrl: null };
  }
  const result = await fetchApi(`/public/merchants/${encodeURIComponent(merchantId)}`);
  if (result.kind !== "ok") return { username: null, avatarUrl: null };
  const data = responseData(result.body);
  if (!data) return { username: null, avatarUrl: null };
  const username = oneLine(data.username, 80);
  const avatarUrl = trustedMediaUrl(data.profilePicture);
  return { username, avatarUrl };
}

async function resolvePostShare(
  kind: ShareKind,
  id: string,
  canonicalUrl: string,
): Promise<ShareResolution> {
  const result = await fetchApi(`/posts/post/${encodeURIComponent(id)}`);
  if (result.kind !== "ok") {
    return unavailable(kind, id, canonicalUrl, unavailableReason(result));
  }

  const post = parsePost(responseData(result.body));
  if (!post) return unavailable(kind, id, canonicalUrl, "error");

  const [{ imageUrl, videoCount }, owner] = await Promise.all([
    selectMedia(post.media),
    fetchPostOwnerPreview(post.merchantId),
  ]);

  return buildPostShare(post, {
    kind,
    id,
    canonicalUrl,
    appUrlId: id,
    merchantId: post.merchantId,
    merchantUsername: owner.username,
    merchantAvatarUrl: owner.avatarUrl,
    imageUrl,
    videoCount,
  });
}

async function inferMerchantKind(
  id: string,
): Promise<"agent" | "seller" | null> {
  const result = await fetchApi(
    `/public/merchants/${encodeURIComponent(id)}/posts?page=1&limit=1`,
  );
  if (result.kind !== "ok") return null;

  const first = record(list(responseData(result.body)?.data)[0]);
  if (!first) return null;

  const rawType = oneLine(first.postType ?? first.type, 20)?.toLowerCase();
  if (rawType === "product") return "seller";
  if (rawType === "property") return "agent";
  if (record(first.product)) return "seller";
  if (record(first.property)) return "agent";
  return null;
}

/** Kind inference through the username-scoped listing feed (no view event). */
export async function inferMerchantKindByUsername(
  rawUsername: string,
): Promise<"agent" | "seller" | null> {
  const username = merchantSubdomainUsername(rawUsername);
  if (!username) return null;
  const result = await fetchApi(
    `/public/storefronts/${encodeURIComponent(username)}/listings?page=1&limit=1`,
  );
  if (result.kind !== "ok") return null;

  const data = responseData(result.body);
  const first = record(list(data?.data)[0]);
  if (!first) return null;

  const rawType = oneLine(first.type, 20)?.toUpperCase();
  if (rawType === "PRODUCT") return "seller";
  if (rawType === "PROPERTY") return "agent";
  return null;
}

function parseLegacyMerchant(data: Record<string, unknown>, id: string): ParsedMerchant {
  const username = oneLine(data.username, 80);
  const joinedName = oneLine(
    [oneLine(data.firstname, 80), oneLine(data.lastname, 80)]
      .filter(Boolean)
      .join(" "),
    120,
  );
  const displayName =
    joinedName ?? (username ? `@${username}` : null) ?? "Kova merchant";
  const planName = oneLine(data.planName, 40);

  return {
    id,
    displayName,
    username,
    profilePicture: data.profilePicture,
    category: oneLine(data.category, 120),
    bio: oneLine(data.bio ?? data.description ?? data.about, 180),
    rating: numberValue(data.rating),
    postCount: numberValue(data.postCount),
    followerCount: numberValue(data.followersCount),
    followingCount: numberValue(data.followingCount),
    dealsCount: numberValue(data.dealsCount),
    isVerified: planName !== null,
  };
}

function parsePublicStorefront(data: Record<string, unknown> | null): ParsedMerchant | null {
  if (!data) return null;
  const id = oneLine(data.id, 128);
  if (!id || !isSafeShareId(id)) return null;
  if (typeof data.isVerified !== "boolean") return null;
  const username = merchantSubdomainUsername(data.username);
  if (!username) return null;
  const displayName =
    oneLine(data.displayName, 120) ?? (username ? `@${username}` : null) ?? "Kova merchant";

  return {
    id,
    displayName,
    username,
    profilePicture: data.profilePicture,
    category: oneLine(data.category, 120),
    bio: oneLine(data.bio ?? data.description ?? data.about, 180),
    rating: numberValue(data.rating),
    postCount: numberValue(data.listingsCount),
    followerCount: numberValue(data.followerCount),
    followingCount: null,
    dealsCount: numberValue(data.dealsCount),
    isVerified: data.isVerified,
  };
}

function publicProfileLabel(
  handle: string | null,
  appKind: "agent" | "seller" | null,
): string {
  if (handle) return handle;
  if (appKind === "agent") return "Kova Agent";
  if (appKind === "seller") return "Kova Seller";
  return "Kova Showroom";
}

function defaultOfferSummary(
  category: string | null,
  appKind: "agent" | "seller" | null,
  bio: string | null,
): string {
  if (bio) return bio;
  if (category) {
    return appKind === "agent"
      ? `Properties & listings in ${category} on Kova.`
      : appKind === "seller"
        ? `Products & deals in ${category} on Kova.`
        : `Listings in ${category} on Kova.`;
  }
  if (appKind === "agent") return "Property listings for rent & sale on Kova.";
  if (appKind === "seller") return "Browse available products & deals on Kova.";
  return "Browse published listings on Kova.";
}

function buildDynamicOfferSummary(
  categories: string[],
  fallbackCategory: string | null,
  appKind: "agent" | "seller" | null,
  bio: string | null,
): string {
  if (bio) return bio;
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of categories) {
    const clean = oneLine(raw, 48);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(clean);
    if (unique.length === 2) break;
  }
  if (unique.length === 0) return defaultOfferSummary(fallbackCategory, appKind, null);
  const verb = appKind === "agent" ? "Property listings in" : appKind === "seller" ? "Offers" : "Listings in";
  const hasMore = categories.length > unique.length;
  if (unique.length === 1) {
    return `${verb} ${unique[0]} on Kova.`;
  }
  return hasMore
    ? `${verb} ${unique[0]}, ${unique[1]} & more on Kova.`
    : `${verb} ${unique[0]} & ${unique[1]} on Kova.`;
}

async function buildMerchantShare(
  merchant: ParsedMerchant,
  opts: {
    kind: ShareKind;
    canonicalUrl: string;
    appKind: "agent" | "seller" | null;
  },
): Promise<ResolvedMerchantShare> {
  const avatar = await selectAvatar(merchant.profilePicture);
  const avatarDimensions = avatar ? await probeImageDimensions(avatar) : null;
  const facts: ShareFact[] = [];
  const push = (label: string, value: string | null) => {
    if (value) facts.push({ label, value });
  };

  push("Category", merchant.category);
  if (merchant.rating !== null && merchant.rating > 0) {
    push("Rating", merchant.rating.toFixed(1));
  }
  if (merchant.postCount !== null) push("Posts", String(Math.max(0, merchant.postCount)));
  if (merchant.followerCount !== null) {
    push("Followers", String(Math.max(0, merchant.followerCount)));
  }
  if (merchant.dealsCount !== null) push("Deals", String(Math.max(0, merchant.dealsCount)));
  if (merchant.followingCount !== null) {
    push("Following", String(Math.max(0, merchant.followingCount)));
  }

  const handle = merchant.username ? `@${merchant.username}` : null;
  // STRICT PRIVACY: Shared link metadata, titles, descriptions, alt text and OG
  // cards must never expose a user's registered full name (displayName/first/last).
  const publicLabel = publicProfileLabel(handle, opts.appKind);
  const offerSummary = defaultOfferSummary(merchant.category, opts.appKind, merchant.bio);
  const safeDealsCount = merchant.dealsCount !== null ? Math.max(0, Math.trunc(merchant.dealsCount)) : null;
  const safePostCount = merchant.postCount !== null ? Math.max(0, Math.trunc(merchant.postCount)) : null;
  const safeFollowerCount = merchant.followerCount !== null ? Math.max(0, Math.trunc(merchant.followerCount)) : null;
  const dealsLabel = safeDealsCount !== null
    ? `${safeDealsCount} deal${safeDealsCount === 1 ? "" : "s"} completed`
    : null;
  const countLabel = safePostCount !== null
    ? opts.appKind === "agent"
      ? `${safePostCount} property listing${safePostCount === 1 ? "" : "s"}`
      : `${safePostCount} product${safePostCount === 1 ? "" : "s"} listed`
    : null;
  const followersLabel = safeFollowerCount !== null
    ? `${safeFollowerCount} follower${safeFollowerCount === 1 ? "" : "s"}`
    : null;
  const metaTitle = publicLabel;
  const metaDescription = [dealsLabel, countLabel, followersLabel]
    .filter((part): part is string => Boolean(part))
    .join(" · ");

  const appUrl = opts.appKind
    ? shareUrl(opts.appKind, merchant.id)
    : `${site.shareOrigin}/explore`;
  const eyebrow =
    opts.appKind === "agent"
      ? "Agent"
      : opts.appKind === "seller"
        ? "Seller"
        : "Kova showroom";

  return {
    status: "ok",
    entity: "merchant",
    kind: opts.kind,
    id: merchant.id,
    canonicalUrl: opts.canonicalUrl,
    appUrl,
    title: merchant.displayName,
    metaTitle,
    description: merchant.bio,
    metaDescription,
    image: avatar
      ? {
          url: avatar,
          alt: `${publicLabel} on Kova`,
          isAvatar: true,
          ...(avatarDimensions ?? {}),
        }
      : null,
    videoCount: 0,
    eyebrow,
    facts,
    price: null,
    priceNgn: null,
    postType: null,
    handle,
    username: merchant.username,
    isVerified: merchant.isVerified,
    category: merchant.category,
    offerSummary,
  };
}

/**
 * Fetches up to the first two published listing images and derives a short
 * dynamic offer summary for profile link preview (OG) cards.
 */
export async function getMerchantPreviewSnapshot(
  id: string,
  username: string | null,
  fallbackCategory: string | null,
  eyebrow: string,
  bio: string | null,
): Promise<MerchantPreviewSnapshot> {
  const storefrontUsername = merchantSubdomainUsername(username);
  const result = storefrontUsername
    ? await getMerchantListings(storefrontUsername, 1, "", 10)
    : await getMerchantPosts(id, 1, "", 10);

  if (result.status !== "ok" || result.posts.length === 0) {
    return { listingImages: [], offerSummary: null };
  }

  const appKind: "agent" | "seller" | null =
    eyebrow.toLowerCase() === "agent"
      ? "agent"
      : eyebrow.toLowerCase() === "seller"
        ? "seller"
        : null;

  const categories: string[] = [];
  const candidateUrls: string[] = [];
  for (const post of result.posts) {
    if (post.category) categories.push(post.category);
    if (candidateUrls.length < 6) {
      const firstImage = post.media.find((item) => item.type === "image");
      if (firstImage && !candidateUrls.includes(firstImage.url)) {
        candidateUrls.push(firstImage.url);
      }
    }
  }

  const probes = await Promise.all(candidateUrls.map((url) => probeMedia(url)));
  const listingImages: string[] = [];
  for (let i = 0; i < candidateUrls.length && listingImages.length < 2; i += 1) {
    if (probes[i] === "image") listingImages.push(candidateUrls[i]);
  }

  return {
    listingImages,
    offerSummary: buildDynamicOfferSummary(categories, fallbackCategory, appKind, bio),
  };
}

/** New username-scoped public storefront (subdomain showroom/search/category). */
export const getStorefront = cache(
  async (rawUsername: string): Promise<StorefrontResolution> => {
    const username = merchantSubdomainUsername(rawUsername);
    if (!username) return { status: "unavailable", reason: "invalid" };

    const result = await fetchApi(`/public/storefronts/${encodeURIComponent(username)}`);
    if (result.kind !== "ok") {
      return { status: "unavailable", reason: storefrontUnavailableReason(result) };
    }

    const parsed = parsePublicStorefront(responseData(result.body));
    if (!parsed) return { status: "unavailable", reason: "error" };
    if (parsed.username !== username) return { status: "unavailable", reason: "not_found" };

    const kind = await inferMerchantKindByUsername(username);

    const merchant = await buildMerchantShare(parsed, {
      kind: "showroom",
      canonicalUrl: shareUrl("showroom", parsed.id),
      appKind: kind,
    });
    return { status: "ok", merchant };
  },
);

/** New username-scoped listing detail for subdomain `/share/:kind/:id` routes. */
export const getStorefrontListing = cache(
  async (
    rawUsername: string,
    slugOrId: string,
    kind?: Extract<ShareKind, "product" | "property" | "post">,
  ): Promise<StorefrontListingResolution> => {
    const username = merchantSubdomainUsername(rawUsername);
    if (!username || !isSafeShareId(slugOrId)) {
      return { status: "unavailable", reason: "invalid" };
    }

    const result = await fetchApi(
      `/public/storefronts/${encodeURIComponent(username)}/listings/${encodeURIComponent(slugOrId)}`,
    );
    if (result.kind !== "ok") {
      return { status: "unavailable", reason: storefrontUnavailableReason(result) };
    }

    const data = responseData(result.body);
    const listingData = record(data?.listing);
    const merchantData = record(data?.merchant);
    if (!data || !listingData || !merchantData) {
      return { status: "unavailable", reason: "error" };
    }

    const listing = parsePublicListing(listingData);
    const merchant = parsePublicStorefront(merchantData);
    if (!listing || !merchant) {
      return { status: "unavailable", reason: "error" };
    }
    if (merchant.username !== username) {
      return { status: "unavailable", reason: "not_found" };
    }
    if (
      (kind === "product" && listing.type !== "PRODUCT") ||
      (kind === "property" && listing.type !== "PROPERTY")
    ) {
      return { status: "unavailable", reason: "not_found" };
    }

    const { imageUrl, videoCount } = await selectMedia(listing.media);

    const canonicalKind: ShareKind =
      kind ?? (listing.type === "PROPERTY" ? "property" : "product");
    // Use the real listing UUID for share/OG/analytics IDs even when the
    // subdomain route resolved the listing by slug.
    const post = buildPostShare(listing, {
      kind: canonicalKind,
      id: listing.id,
      canonicalUrl: shareUrl(canonicalKind, listing.id),
      appUrlId: listing.id,
      merchantId: merchant.id,
      merchantUsername: merchant.username,
      merchantAvatarUrl: trustedMediaUrl(merchant.profilePicture),
      imageUrl,
      videoCount,
    });

    return {
      status: "ok",
      post,
      merchant: {
        id: merchant.id,
        username: merchant.username,
        isVerified: merchant.isVerified,
      },
    };
  },
);

async function resolveMerchantShare(
  kind: ShareKind,
  id: string,
  canonicalUrl: string,
): Promise<ShareResolution> {
  const needsTypeLookup = kind === "showroom" || kind === "invite";

  const [result, inferredKind] = await Promise.all([
    fetchApi(`/public/merchants/${encodeURIComponent(id)}`),
    needsTypeLookup
      ? inferMerchantKind(id)
      : Promise.resolve<"agent" | "seller">(
          kind === "agent" ? "agent" : "seller",
        ),
  ]);

  if (result.kind !== "ok") {
    return unavailable(kind, id, canonicalUrl, unavailableReason(result));
  }

  const data = responseData(result.body);
  if (!data || !isSafeShareId(id)) return unavailable(kind, id, canonicalUrl, "error");

  const merchant = parseLegacyMerchant(data, id);
  const share = await buildMerchantShare(merchant, {
    kind,
    canonicalUrl,
    appKind: inferredKind,
  });
  return share;
}

function toMerchantPost(post: ParsedListing, slug: string | null): MerchantPost {
  return {
    id: post.id,
    slug,
    title: post.name,
    type: post.type,
    category: post.category,
    location: post.location,
    price: post.priceKobo !== null ? formatKobo(post.priceKobo) : null,
    priceBreakdown: post.priceBreakdown,
    period: post.type === "PROPERTY" ? durationLabel(post.duration) : null,
    condition: post.condition ? titleCase(post.condition) : null,
    quantity: post.quantity,
    listingType: listingLabel(post.listingType),
    media: listingMedia(post.media),
  };
}

/**
 * Card data comes from the paginated showroom endpoint, never N detail calls.
 * Media is host-validated here; browser fallbacks handle broken card images.
 * In particular, do not HEAD every card or fetch the full catalogue for metadata.
 */
export async function getMerchantPosts(
  id: string,
  page = 1,
  query = "",
  limit = 20,
): Promise<MerchantPostsResult> {
  if (!isSafeShareId(id)) return { status: "error" };
  const safePage = Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10000) : 1;
  const safeLimit = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 50) : 20;
  const params = new URLSearchParams({ page: String(safePage), limit: String(safeLimit) });
  if (query.trim()) params.set("q", query.trim().slice(0, 120));
  const result = await fetchApi(
    `/public/merchants/${encodeURIComponent(id)}/posts?${params}`,
  );
  if (result.kind !== "ok") return { status: "error" };
  const data = responseData(result.body);
  if (!data || !Array.isArray(data.data)) return { status: "error" };

  const posts: MerchantPost[] = [];
  for (const item of data.data) {
    const post = parsePost(record(item));
    if (!post) continue;
    posts.push(toMerchantPost(post, null));
  }

  // A malformed page is not an empty showroom.
  if (data.data.length > 0 && posts.length === 0) return { status: "error" };
  return {
    status: "ok",
    posts,
    page: safePage,
    hasNext: data.hasNext === true && posts.length > 0,
  };
}

/** Username-scoped public listings feed for subdomain + migrated www showrooms. */
export async function getMerchantListings(
  rawUsername: string,
  page = 1,
  query = "",
  limit = 20,
): Promise<MerchantPostsResult> {
  const username = merchantSubdomainUsername(rawUsername);
  if (!username) return { status: "error" };
  const safePage = Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10000) : 1;
  const safeLimit = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 50) : 20;
  const params = new URLSearchParams({ page: String(safePage), limit: String(safeLimit) });
  if (query.trim()) params.set("q", query.trim().slice(0, 120));

  const result = await fetchApi(
    `/public/storefronts/${encodeURIComponent(username)}/listings?${params}`,
  );
  if (result.kind !== "ok") return { status: "error" };
  const data = responseData(result.body);
  if (!data || !Array.isArray(data.data)) return { status: "error" };

  const posts: MerchantPost[] = [];
  for (const item of data.data) {
    const listing = parsePublicListing(record(item));
    if (!listing) continue;
    posts.push(toMerchantPost(listing, listing.slug));
  }

  if (data.data.length > 0 && posts.length === 0) return { status: "error" };
  return {
    status: "ok",
    posts,
    page: safePage,
    hasNext: data.hasNext === true && posts.length > 0,
  };
}

export function merchantPostCategory(post: MerchantPost): string {
  return post.category || (post.type === "PROPERTY" ? "Properties" : "Products");
}

async function scanCategory(
  fetchPage: (page: number) => Promise<MerchantPostsResult>,
  category: string,
  page: number,
  query: string,
  validateTarget: boolean,
): Promise<MerchantPostsResult> {
  if (!validateTarget) return { status: "error" };
  const safePage = Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10000) : 1;
  const offset = (safePage - 1) * 20;
  const matches: MerchantPost[] = [];
  const seen = new Set<string>();
  const target = category.trim().replace(/\s+/g, " ").toLowerCase();
  if (!target || target.length > 120) return { status: "error" };

  // Bound upstream work. Reaching the guard is an explicit load error, not a
  // false empty state. A native API category filter can replace this scan later.
  for (let apiPage = 1; apiPage <= 50; apiPage += 1) {
    const result = await fetchPage(apiPage);
    if (result.status !== "ok") return result;
    let added = 0;
    for (const post of result.posts) {
      if (seen.has(post.id)) continue;
      seen.add(post.id);
      added += 1;
      if (merchantPostCategory(post).toLowerCase() === target) matches.push(post);
    }
    if (result.posts.length > 0 && added === 0) return { status: "error" };
    if (matches.length > offset + 20 || !result.hasNext) {
      return {
        status: "ok",
        posts: matches.slice(offset, offset + 20),
        page: safePage,
        hasNext: matches.length > offset + 20,
      };
    }
  }
  return { status: "error" };
  void query;
}

/** Legacy category scan for www ID-keyed showrooms. */
export async function getMerchantCategoryPosts(
  id: string,
  category: string,
  page = 1,
  query = "",
): Promise<MerchantPostsResult> {
  if (!isSafeShareId(id)) return { status: "error" };
  return scanCategory(
    (apiPage) => getMerchantPosts(id, apiPage, query, 50),
    category,
    page,
    query,
    true,
  );
}

/** New username-scoped category scan (same bounded client-side scan). */
export async function getStorefrontCategoryListings(
  rawUsername: string,
  category: string,
  page = 1,
  query = "",
): Promise<MerchantPostsResult> {
  const username = merchantSubdomainUsername(rawUsername);
  if (!username) return { status: "error" };
  return scanCategory(
    (apiPage) => getMerchantListings(username, apiPage, query, 50),
    category,
    page,
    query,
    true,
  );
}

/**
 * Memoised per server render pass so `generateMetadata` and the page share one
 * API lookup (and one set of media HEAD checks) for the same link.
 *
 * This remains the legacy ID-keyed resolver for www share pages and OG routes.
 * Subdomain pages call the username-scoped helpers above.
 */
export const resolveShare = cache(
  async (rawKind: string, rawId: string): Promise<ShareResolution> => {
    if (!isShareKind(rawKind) || !isSafeShareId(rawId)) {
      return {
        status: "unavailable",
        kind: rawKind,
        id: rawId,
        canonicalUrl: `${site.shareOrigin}/share/`,
        reason: "invalid",
      };
    }

    const kind = rawKind;
    const id = rawId;
    const canonicalUrl = shareUrl(kind, id);

    if (kind === "product" || kind === "property" || kind === "post") {
      return resolvePostShare(kind, id, canonicalUrl);
    }

    return resolveMerchantShare(kind, id, canonicalUrl);
  },
);
