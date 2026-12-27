import type { Product, Vendor } from "./types";
import type {
  PublicFeeBreakdownDTO,
  PublicListingDTO,
  PublicMerchantDTO,
} from "./api";

/** Maps the backend public DTOs onto the storefront UI types (visual layer only). */

export function toVendor(merchant: PublicMerchantDTO): Vendor {
  const category = merchant.category ?? "";
  const isAgentLike = /propert|agent|real estate/i.test(category);
  return {
    id: merchant.id,
    username: merchant.username,
    fullName: merchant.displayName,
    role: category || "Vendor",
    profileType: isAgentLike ? "agent" : "vendor",
    categoryBadge: merchant.category ?? undefined,
    avatarUrl: merchant.profilePicture,
    coverImage: merchant.profilePicture,
    location: "",
    bio: "",
    verificationStatus: merchant.isVerified ? "verified" : "unverified",
    verificationTier: merchant.verificationTier ?? null,
    eligible: true,
    rating: merchant.rating ?? 0,
    ratingCount: merchant.ratingCount,
    stats: {
      posts: merchant.listingsCount,
      followers: merchant.followerCount,
      deals: merchant.dealsCount,
      views: 0,
    },
    memberSince: "",
  };
}

export interface StorefrontProduct extends Product {
  effectiveAvailable: boolean;
  effectiveRemaining: number;
}

function feeDisplayKobo(
  amountKobo: number,
  breakdown: PublicFeeBreakdownDTO | undefined
): number | undefined {
  if (!breakdown) return undefined;
  if (
    breakdown.currency !== "NGN" ||
    breakdown.subtotalKobo !== amountKobo ||
    !Number.isSafeInteger(breakdown.platformFeeKobo) ||
    breakdown.platformFeeKobo < 0 ||
    !Number.isSafeInteger(breakdown.totalPayableKobo) ||
    breakdown.totalPayableKobo !==
      breakdown.subtotalKobo + breakdown.platformFeeKobo
  ) {
    return undefined;
  }
  return breakdown.totalPayableKobo;
}

export function toProduct(listing: PublicListingDTO, merchantId: string): StorefrontProduct {
  const details = listing.details;
  const videoUrl = listing.media.find((m) => /\.(mp4|webm|mov)(\?|$)/i.test(m));
  const isProperty = details.kind === "PROPERTY";
  const quantity = isProperty ? 1 : (details.quantity ?? 0);
  const priceKobo = isProperty
    ? details.rent
    : (details.displayPrice ?? details.price);
  return {
    id: listing.id,
    slug: listing.slug ?? undefined,
    vendorId: merchantId,
    name: listing.title,
    description: listing.description ?? "",
    price: priceKobo / 100,
    priceKobo,
    pricePeriod: isProperty ? (details.duration ?? undefined) : undefined,
    deliveryFee: 0,
    inspectionFee: isProperty ? details.inspectionFee / 100 : undefined,
    inspectionFeeDisplayKobo: isProperty
      ? feeDisplayKobo(details.inspectionFee, details.inspectionFeeBreakdown)
      : undefined,
    cautionFee:
      isProperty && details.cautionFee !== null
        ? details.cautionFee / 100
        : undefined,
    agentFee: isProperty ? details.agentFee / 100 : undefined,
    agentFeeDisplayKobo: isProperty
      ? feeDisplayKobo(details.agentFee, details.agentFeeBreakdown)
      : undefined,
    amenities: isProperty ? details.amenities : undefined,
    listingType: isProperty ? (details.type.toLowerCase() === "sale" ? "sale" : "rent") : undefined,
    condition: isProperty || details.condition === "NEW" ? "New" : "Fairly Used",
    category: listing.category ?? "",
    location: listing.location ?? "",
    images: listing.media.length > 0 ? listing.media : listing.thumbnail ? [listing.thumbnail] : [],
    isVideo: Boolean(videoUrl),
    videoUrl,
    quantity,
    status: "approved",
    availability: quantity > 0 ? "available" : "unavailable",
    createdAt: listing.createdAt,
    updatedAt: listing.createdAt,
    effectiveAvailable: quantity > 0,
    effectiveRemaining: quantity,
  };
}
