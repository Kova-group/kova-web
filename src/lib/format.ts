import type { Product, PropertyListingType } from "./types";

export const KOVA_COMMISSION_RATE = 0.049; // 4.9%
export const KOVA_PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.kovamarketplace.app";

export function formatBusinessName(name: string | null | undefined): string {
  const clean = (name ?? "").trim().replace(/^@+/, "");
  return clean ? `@${clean}` : "@NoviMart";
}

export function formatNaira(amount: number): string {
  if (!Number.isFinite(amount)) return "₦0";
  const amountKobo = Math.round(Math.abs(amount) * 100);
  const naira = Math.floor(amountKobo / 100);
  const kobo = amountKobo % 100;
  const sign = amount < 0 ? "-" : "";
  const whole = naira.toLocaleString("en-NG");
  return `₦${sign}${whole}${kobo === 0 ? "" : `.${String(kobo).padStart(2, "0")}`}`;
}

/** Format a backend kobo amount as Naira without losing fractional naira. */
export function formatKoboAsNaira(amountKobo: number): string {
  if (!Number.isSafeInteger(amountKobo) || amountKobo < 0) return "₦0";
  const naira = Math.floor(amountKobo / 100).toLocaleString("en-NG");
  const kobo = amountKobo % 100;
  return `₦${naira}${kobo === 0 ? "" : `.${String(kobo).padStart(2, "0")}`}`;
}

export function calculateCommission(subtotal: number): {
  commissionRate: number;
  kovaCommission: number;
  vendorBalance: number;
} {
  const kovaCommission = Math.round(subtotal * KOVA_COMMISSION_RATE);
  const vendorBalance = subtotal - kovaCommission;
  return {
    commissionRate: KOVA_COMMISSION_RATE,
    kovaCommission,
    vendorBalance,
  };
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-NG", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Lagos",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function getInitials(name: string): string {
  return (
    name
      .replace(/^@+/, "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "K"
  );
}

type ListingTitleInput = Pick<
  Product,
  | "name"
  | "category"
  | "bedrooms"
  | "listingType"
  | "pricePeriod"
  | "inspectionFee"
  | "agentFee"
>;

function isPropertyLike(product: ListingTitleInput): boolean {
  const cat = (product.category || "").toLowerCase();
  if (
    cat.includes("propert") ||
    cat.includes("apartment") ||
    cat.includes("real estate") ||
    cat.includes("bedroom") ||
    cat.includes("duplex") ||
    cat.includes("flat")
  ) {
    return true;
  }
  return (
    typeof product.bedrooms === "number" ||
    Boolean(product.listingType) ||
    (typeof product.inspectionFee === "number" && product.inspectionFee > 0) ||
    (typeof product.agentFee === "number" && product.agentFee > 0)
  );
}

export function resolvePropertyListingType(
  product: Pick<Product, "listingType" | "name" | "pricePeriod">
): PropertyListingType | null {
  const raw = String(product.listingType ?? "")
    .trim()
    .toLowerCase();
  if (raw === "rent" || raw === "for_rent" || raw === "for rent" || raw === "rental" || raw === "lease") {
    return "rent";
  }
  if (raw === "sale" || raw === "for_sale" || raw === "for sale" || raw === "buy") {
    return "sale";
  }

  // Fallback only if legacy/synced property omitted explicit listingType
  if (/\bfor\s+sale\b/i.test(product.name || "")) return "sale";
  if (/\bfor\s+rent\b/i.test(product.name || "")) return "rent";
  if (product.pricePeriod && product.pricePeriod.trim().length > 0) {
    return "rent";
  }

  return null;
}

export function formatListingTitle(product: ListingTitleInput): string {
  const rawName = (product.name ?? "").trim();
  if (!isPropertyLike(product)) {
    return rawName;
  }

  const listingType = resolvePropertyListingType(product);
  const cleanedBase = rawName
    .replace(/,?\s*\bfor\s+(rent|sale)\b\s*$/i, "")
    .trim();

  const hasBedroomInTitle =
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*[-\s]?\s*bed(?:room)?s?\b/i.test(
      cleanedBase
    );
  const baseWithBedroom =
    !hasBedroomInTitle &&
    typeof product.bedrooms === "number" &&
    product.bedrooms > 0
      ? `${Math.floor(product.bedrooms)} Bedroom ${cleanedBase}`
      : cleanedBase;

  if (!listingType) {
    return baseWithBedroom;
  }

  const statusSuffix = listingType === "sale" ? ", For Sale" : ", For Rent";
  return `${baseWithBedroom}${statusSuffix}`;
}
