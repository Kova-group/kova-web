import { cache } from "react";

import { isSafeShareId, isShareKind, shareUrl, type ShareKind } from "@/lib/share";
import { site } from "@/lib/site";
import { merchantSubdomainUsername } from "@/lib/share/subdomains";

/**
 * Server-side retrieval for share pages, metadata and generated OG cards.
 *
 * The only public endpoints used here are:
 *   GET /api/v1/posts/post/:postId
 *   GET /api/v1/public/merchants/:merchantId
 *   GET /api/v1/public/merchants/:merchantId/posts
 *   GET /api/v1/public/merchants?q=:username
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
  media: ListingMedia[];
  category: string | null;
  location: string | null;
  condition: string | null;
  quantity: number | null;
  listingType: string | null;
  amenities: string[];
  fees: ShareFact[];
  rentForTwo: string | null;
  ratingAvg: number | null;
  ratingCount: number | null;
  reviews: ShareReviewsResult;
};

export type ListingMedia = { url: string; type: "image" | "video" };

export type MerchantPost = {
  id: string;
  title: string;
  type: "PRODUCT" | "PROPERTY";
  category: string | null;
  location: string | null;
  price: string | null;
  period: string | null;
  condition: string | null;
  quantity: number | null;
  listingType: string | null;
  media: ListingMedia[];
};

export type MerchantPostsResult =
  | { status: "ok"; posts: MerchantPost[]; page: number; hasNext: boolean }
  | { status: "error" };

export type ShareReview = {
  reviewerName: string;
  avatarUrl: string | null;
  rating: number;
  comment: string | null;
  dateLabel: string | null;
};

/** Public reviews are best-effort enrichment: a failed fetch must never
 *  take down the post/merchant share itself, and must never be rendered
 *  as an empty review list. */
export type ShareReviewsResult =
  | { status: "ok"; average: number | null; count: number; reviews: ShareReview[] }
  | { status: "error" };

export type MerchantVerifiedType = "gold" | "blue";

export type ResolvedMerchantShare = ResolvedBase & {
  entity: "merchant";
  postType: null;
  handle: string | null;
  /** Matches the app: GOLD/ELITE gold, STANDARD blue, otherwise no badge. */
  verifiedType: MerchantVerifiedType | null;
  category: string | null;
  ratingAvg: number | null;
  ratingCount: number | null;
  reviews: ShareReviewsResult;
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

export type MerchantUsernameResolution =
  | { status: "ok"; id: string }
  | { status: "unavailable"; reason: "invalid" | "not_found" | "ambiguous" | "error" };

type ApiResult =
  | { kind: "ok"; body: unknown }
  | { kind: "not_found" }
  | { kind: "invalid" }
  | { kind: "error" };

type ParsedPost = {
  id: string;
  type: "PRODUCT" | "PROPERTY";
  name: string;
  description: string | null;
  media: unknown[];
  category: string | null;
  location: string | null;
  priceKobo: number | null;
  condition: string | null;
  quantity: number | null;
  duration: string | null;
  listingType: string | null;
  amenities: string[];
  agentFee: number | null;
  cautionFee: number | null;
  inspectionFee: number | null;
  merchantId: string | null;
  rentForTwo: number | null;
  ratingAvg: number | null;
  ratingCount: number | null;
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
      // Public merchant reads are safe to retry once on a transient failure.
      // Do not retry post detail GETs: the backend counts those as clicks.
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

/** Public search is fuzzy. Scan its bounded result set and require exactly one
 * exact username, ignoring case. Never let ranking choose a subdomain owner.
 * No persistent cache: renames and duplicate usernames must take effect promptly.
 */
export const findMerchantByUsername = cache(async (rawUsername: string): Promise<MerchantUsernameResolution> => {
  const username = merchantSubdomainUsername(rawUsername);
  if (!username) return { status: "unavailable", reason: "invalid" };
  const seen = new Set<string>();
  let match: string | null = null;
  for (let page = 1; page <= 10; page += 1) {
    const params = new URLSearchParams({ page: String(page), limit: "50", q: username });
    const result = await fetchApi(`/public/merchants?${params}`);
    if (result.kind !== "ok") return { status: "unavailable", reason: "error" };
    const data = responseData(result.body);
    if (!data || !Array.isArray(data.data) || typeof data.hasNext !== "boolean") {
      return { status: "unavailable", reason: "error" };
    }
    let added = 0;
    for (const raw of data.data) {
      const merchant = record(raw);
      if (!merchant || typeof merchant.id !== "string" || !isSafeShareId(merchant.id)
        || (merchant.username !== null && typeof merchant.username !== "string")) {
        return { status: "unavailable", reason: "error" };
      }
      if (seen.has(merchant.id)) continue;
      seen.add(merchant.id);
      added += 1;
      if (merchantSubdomainUsername(merchant.username) === username) {
        if (match && match !== merchant.id) return { status: "unavailable", reason: "ambiguous" };
        match = merchant.id;
      }
    }
    if ((data.data.length > 0 && added === 0) || (data.data.length === 0 && data.hasNext)) {
      return { status: "unavailable", reason: "error" };
    }
    if (!data.hasNext) {
      return match ? { status: "ok", id: match } : { status: "unavailable", reason: "not_found" };
    }
  }
  return { status: "unavailable", reason: "error" };
});

function parsePost(data: Record<string, unknown> | null): ParsedPost | null {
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

  return {
    id,
    type: rawType,
    name,
    description: text(data.description),
    media: list(data.media),
    category,
    location: oneLine(data.location, 180),
    priceKobo:
      rawType === "PRODUCT"
        ? numberValue(details.price)
        : numberValue(details.rent),
    condition: oneLine(details.condition, 40),
    quantity: numberValue(details.quantity),
    duration: oneLine(details.duration, 40),
    listingType: oneLine(details.type, 40),
    amenities: stringList(details.amenities),
    agentFee: numberValue(details.agentFee),
    cautionFee: numberValue(details.cautionFee),
    inspectionFee: numberValue(details.inspectionFee),
    merchantId:
      typeof data.merchantId === "string" && isSafeShareId(data.merchantId)
        ? data.merchantId
        : null,
    rentForTwo: numberValue(details.rentForTwo),
    ratingAvg: numberValue(data.ratingAvg),
    ratingCount: numberValue(data.ratingCount),
  };
}

function postFacts(post: ParsedPost): ShareFact[] {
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
    push("Agent fee", formatKobo(post.agentFee));
  }
  if (post.cautionFee !== null) {
    push("Caution fee", formatKobo(post.cautionFee));
  }
  if (post.inspectionFee !== null) {
    push("Inspection fee", formatKobo(post.inspectionFee));
  }

  return facts;
}

function metaDescriptionForPost(
  post: ParsedPost,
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

function unavailable(
  kind: string,
  id: string,
  canonicalUrl: string,
  reason: UnavailableShare["reason"],
): UnavailableShare {
  return { status: "unavailable", kind, id, canonicalUrl, reason };
}

function reviewDateLabel(value: unknown): string | null {
  const textValue = oneLine(value, 64);
  if (!textValue) return null;
  const date = new Date(textValue);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function parseShareReviews(
  body: unknown,
  averageHint: number | null,
  mapItem: (item: Record<string, unknown>) => ShareReview | null,
): ShareReviewsResult {
  const data = responseData(body);
  if (!data || !Array.isArray(data.reviews)) return { status: "error" };
  const reviews = data.reviews
    .map((raw) => {
      const item = record(raw);
      return item ? mapItem(item) : null;
    })
    .filter((item): item is ShareReview => item !== null);
  const rawTotal = numberValue(data.total);
  const count = rawTotal !== null && rawTotal >= 0 ? Math.trunc(rawTotal) : reviews.length;
  let average = averageHint;
  if (average === null) {
    for (const raw of data.reviews) {
      const post = record(record(raw)?.post);
      const fromPost = numberValue(post?.ratingAvg);
      if (fromPost !== null) { average = fromPost; break; }
    }
  }
  return { status: "ok", average, count, reviews };
}

async function fetchPostReviews(postId: string, averageHint: number | null): Promise<ShareReviewsResult> {
  const result = await fetchApi(`/posts/post/${encodeURIComponent(postId)}/review?page=1&limit=10`);
  if (result.kind !== "ok") return { status: "error" };
  try {
    return parseShareReviews(result.body, averageHint, (item) => {
      const rating = numberValue(item.rating);
      if (rating === null || rating < 1 || rating > 5) return null;
      const reviewer = record(item.reviewer);
      const name =
        oneLine([oneLine(reviewer?.firstname, 80), oneLine(reviewer?.lastname, 80)].filter(Boolean).join(" "), 120) ??
        oneLine(reviewer?.username, 80) ??
        "Kova reviewer";
      return {
        reviewerName: name,
        avatarUrl: trustedMediaUrl(reviewer?.profilePicture),
        rating,
        comment: text(item.comment, 1000),
        dateLabel: reviewDateLabel(item.updatedAt),
      };
    });
  } catch {
    return { status: "error" };
  }
}

async function fetchMerchantReviews(merchantId: string): Promise<ShareReviewsResult> {
  const result = await fetchApi(`/merchants/${encodeURIComponent(merchantId)}/review?page=1&limit=10`);
  if (result.kind !== "ok") return { status: "error" };
  try {
    const merchant = record(responseData(result.body)?.merchant);
    return parseShareReviews(result.body, numberValue(merchant?.rating), (item) => {
      const rating = numberValue(item.rating);
      if (rating === null || rating < 1 || rating > 5) return null;
      return {
        reviewerName: oneLine(item.reviewer, 120) ?? "Kova reviewer",
        avatarUrl: trustedMediaUrl(item.reviewerPfp),
        rating,
        comment: text(item.comment, 1000),
        dateLabel: reviewDateLabel(item.modifiedLast),
      };
    });
  } catch {
    return { status: "error" };
  }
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

  const [{ imageUrl, videoCount }, reviews] = await Promise.all([
    selectMedia(post.media),
    fetchPostReviews(post.id, post.ratingAvg),
  ]);
  const appKind: ShareKind = post.type === "PROPERTY" ? "property" : "product";
  const appUrl = shareUrl(appKind, id);

  const duration = durationLabel(post.duration);
  const price =
    post.priceKobo !== null
      ? `${formatKobo(post.priceKobo)}${duration ? ` ${duration}` : ""}`
      : null;
  const priceNgn =
    post.priceKobo !== null
      ? `${formatKobo(post.priceKobo, "NGN ")}${duration ? ` ${duration}` : ""}`
      : null;

  const metaDescription = metaDescriptionForPost(post, price);

  return {
    status: "ok",
    entity: "post",
    kind,
    id,
    canonicalUrl,
    appUrl,
    title: post.name,
    metaTitle: price ? `${post.name} · ${price}` : post.name,
    description: post.description,
    metaDescription,
    image: imageUrl
      ? {
          url: imageUrl,
          alt: `${post.name} on Kova`,
          isAvatar: false,
        }
      : null,
    videoCount,
    eyebrow:
      post.type === "PROPERTY" ? "Property listing" : "Marketplace item",
    facts: postFacts(post),
    price,
    priceNgn,
    postType: post.type,
    handle: null,
    merchantId: post.merchantId,
    media: listingMedia(post.media),
    category: post.category,
    location: post.location,
    condition: post.condition ? titleCase(post.condition) : null,
    quantity: post.quantity,
    listingType: listingLabel(post.listingType),
    amenities: post.amenities,
    fees: postFacts(post).filter((fact) =>
      ["Inspection fee", "Caution fee", "Agent fee"].includes(fact.label),
    ),
    rentForTwo:
      post.rentForTwo !== null ? formatKobo(post.rentForTwo) : null,
    ratingAvg: post.ratingAvg,
    ratingCount: post.ratingCount,
    reviews,
  };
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

async function resolveMerchantShare(
  kind: ShareKind,
  id: string,
  canonicalUrl: string,
): Promise<ShareResolution> {
  const needsTypeLookup = kind === "showroom" || kind === "invite";

  const [result, inferredKind, reviews] = await Promise.all([
    fetchApi(`/public/merchants/${encodeURIComponent(id)}`),
    needsTypeLookup
      ? inferMerchantKind(id)
      : Promise.resolve<"agent" | "seller">(
          kind === "agent" ? "agent" : "seller",
        ),
    fetchMerchantReviews(id),
  ]);

  if (result.kind !== "ok") {
    return unavailable(kind, id, canonicalUrl, unavailableReason(result));
  }

  const data = responseData(result.body);
  if (!data) return unavailable(kind, id, canonicalUrl, "error");

  const username = oneLine(data.username, 80);
  const name =
    oneLine(
      [oneLine(data.firstname, 80), oneLine(data.lastname, 80)]
        .filter(Boolean)
        .join(" "),
      120,
    ) ??
    (username ? `@${username}` : null) ??
    "Kova merchant";

  const avatar = await selectAvatar(data.profilePicture);
  const category = oneLine(data.category, 120);
  const planName = oneLine(data.planName, 40);
  const plan = planName?.toLowerCase() ?? "";
  const verifiedType: MerchantVerifiedType | null = plan.startsWith("elite") || plan.startsWith("gold")
    ? "gold"
    : plan.startsWith("standard")
      ? "blue"
      : null;
  const rating = numberValue(data.rating);
  const ratingCount = numberValue(data.ratingCount);
  const postCount = numberValue(data.postCount);
  const dealsCount = numberValue(data.dealsCount);
  const followersCount = numberValue(data.followersCount);
  const followingCount = numberValue(data.followingCount);

  const appKind = inferredKind;
  const appUrl = appKind
    ? shareUrl(appKind, id)
    : `${site.shareOrigin}/explore`;

  const facts: ShareFact[] = [];
  const push = (label: string, value: string | null) => {
    if (value) facts.push({ label, value });
  };

  push("Category", category);
  if (rating !== null && rating > 0) {
    push("Rating", ratingCount !== null && ratingCount > 0 ? `${rating.toFixed(1)} (${ratingCount} reviews)` : rating.toFixed(1));
  }
  if (postCount !== null) push("Posts", String(Math.max(0, postCount)));
  if (followersCount !== null) {
    push("Followers", String(Math.max(0, followersCount)));
  }
  if (dealsCount !== null) push("Deals", String(Math.max(0, dealsCount)));
  if (followingCount !== null) {
    push("Following", String(Math.max(0, followingCount)));
  }

  const handle = username ? `@${username}` : null;
  const metaDescription =
    [
      name,
      handle,
      category,
      rating !== null && rating > 0
        ? ratingCount !== null && ratingCount > 0
          ? `Rating ${rating.toFixed(1)} (${ratingCount} reviews)`
          : `Rating ${rating.toFixed(1)}`
        : null,
      postCount !== null ? `${postCount} posts` : null,
      followersCount !== null ? `${followersCount} followers` : null,
    ]
      .filter((part): part is string => Boolean(part))
      .join(" · ") + ".";

  return {
    status: "ok",
    entity: "merchant",
    kind,
    id,
    canonicalUrl,
    appUrl,
    title: name,
    metaTitle: handle ? `${name} (${handle})` : name,
    description: null,
    metaDescription,
    image: avatar
      ? {
          url: avatar,
          alt: `${name} profile picture on Kova`,
          isAvatar: true,
        }
      : null,
    videoCount: 0,
    eyebrow:
      appKind === "agent"
        ? "Agent"
        : appKind === "seller"
          ? "Seller"
          : "Kova merchant",
    facts,
    price: null,
    priceNgn: null,
    postType: null,
    handle,
    verifiedType,
    category,
    ratingAvg: rating,
    ratingCount,
    reviews,
  };
}

/** Card data comes from the paginated showroom endpoint, never N detail calls.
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
    posts.push({
      id: post.id,
      title: post.name,
      type: post.type,
      category: post.category,
      location: post.location,
      price: post.priceKobo !== null ? formatKobo(post.priceKobo) : null,
      period: post.type === "PROPERTY" ? durationLabel(post.duration) : null,
      condition: post.condition ? titleCase(post.condition) : null,
      quantity: post.quantity,
      listingType: listingLabel(post.listingType),
      media: listingMedia(post.media),
    });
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

export function merchantPostCategory(post: MerchantPost): string {
  return post.category || (post.type === "PROPERTY" ? "Properties" : "Products");
}

/** The public API has no category filter yet. Scan merchant-scoped list pages,
 * not post-detail endpoints, until this category page and one lookahead item
 * are known. Never return a truncated scan as a complete category.
 */
export async function getMerchantCategoryPosts(
  id: string,
  category: string,
  page = 1,
  query = "",
): Promise<MerchantPostsResult> {
  const safePage = Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10000) : 1;
  const offset = (safePage - 1) * 20;
  const matches: MerchantPost[] = [];
  const seen = new Set<string>();
  const target = category.trim().replace(/\s+/g, " ").toLowerCase();
  if (!isSafeShareId(id) || !target || target.length > 120) return { status: "error" };

  // Bound upstream work. Reaching the guard is an explicit load error, not a
  // false empty state. A native API category filter can replace this scan later.
  for (let apiPage = 1; apiPage <= 50; apiPage += 1) {
    const result = await getMerchantPosts(id, apiPage, query, 50);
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
}

/**
 * Memoised per server render pass so `generateMetadata` and the page share one
 * API lookup (and one set of media HEAD checks) for the same link.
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
