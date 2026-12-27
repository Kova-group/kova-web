import { describe, expect, it } from "vitest";
import type { PublicListingDTO } from "../src/lib/api";
import { toProduct } from "../src/lib/adapters";
import { formatKoboAsNaira, formatNaira } from "../src/lib/format";

const propertyDetails: Extract<PublicListingDTO["details"], { kind: "PROPERTY" }> = {
  kind: "PROPERTY",
  name: "Sunny Flat",
  rent: 12000000,
  rentForTwo: null,
  duration: "per year",
  amenities: [],
  type: "RENT",
  agentFee: 1000000,
  agentFeeBreakdown: {
    subtotalKobo: 1000000,
    platformFeeKobo: 49000,
    totalPayableKobo: 1049000,
    ratePercent: 4.9,
    currency: "NGN",
  },
  inspectionFee: 250000,
  inspectionFeeBreakdown: {
    subtotalKobo: 250000,
    platformFeeKobo: 12250,
    totalPayableKobo: 262250,
    ratePercent: 4.9,
    currency: "NGN",
  },
  cautionFee: 0,
};

const propertyListing: PublicListingDTO = {
  id: "property-1",
  slug: "sunny-flat",
  type: "PROPERTY",
  title: "Sunny Flat",
  description: "A bright apartment.",
  thumbnail: null,
  media: [],
  category: "Property",
  location: "Ikeja, Lagos",
  createdAt: "2026-12-27T00:00:00.000Z",
  details: propertyDetails,
};

describe("public commission display", () => {
  it("maps server property fee totals without changing raw fee values", () => {
    const product = toProduct(propertyListing, "merchant-1");

    expect(product.agentFee).toBe(10000);
    expect(product.agentFeeDisplayKobo).toBe(1049000);
    expect(product.inspectionFee).toBe(2500);
    expect(product.inspectionFeeDisplayKobo).toBe(262250);
    expect(product.cautionFee).toBe(0);
  });

  it("formats whole and fractional kobo as precise Naira values", () => {
    expect(formatKoboAsNaira(1049000)).toBe("₦10,490");
    expect(formatKoboAsNaira(262250)).toBe("₦2,622.50");
    expect(formatKoboAsNaira(30900000)).toBe("₦309,000");
    expect(formatKoboAsNaira(0)).toBe("₦0");
    expect(formatNaira(2622.5)).toBe("₦2,622.50");
  });

  it("preserves the existing product displayPrice total in kobo", () => {
    const listing: PublicListingDTO = {
      ...propertyListing,
      id: "product-1",
      slug: "phone",
      type: "PRODUCT",
      category: "Phones",
      details: {
        kind: "PRODUCT",
        name: "Phone",
        price: 30000000,
        platformFee: 900000,
        displayPrice: 30900000,
        platformFeeRatePercent: 3,
        condition: "NEW",
        quantity: 2,
      },
    };
    const product = toProduct(listing, "merchant-1");

    expect(product.priceKobo).toBe(30900000);
    expect(formatKoboAsNaira(product.priceKobo ?? -1)).toBe("₦309,000");
  });

  it("does not invent commissions or defaults for zero or legacy fees", () => {
    const zeroListing: PublicListingDTO = {
      ...propertyListing,
      details: {
        ...propertyDetails,
        agentFee: 0,
        inspectionFee: 0,
        agentFeeBreakdown: {
          subtotalKobo: 0,
          platformFeeKobo: 0,
          totalPayableKobo: 0,
          ratePercent: 4.9,
          currency: "NGN",
        },
        inspectionFeeBreakdown: {
          subtotalKobo: 0,
          platformFeeKobo: 0,
          totalPayableKobo: 0,
          ratePercent: 4.9,
          currency: "NGN",
        },
      },
    };
    const legacyListing: PublicListingDTO = {
      ...propertyListing,
      details: {
        kind: "PROPERTY",
        name: "Sunny Flat",
        rent: 12000000,
        rentForTwo: null,
        duration: "per year",
        amenities: [],
        type: "RENT",
        agentFee: 1000000,
        inspectionFee: 250000,
        cautionFee: null,
      },
    };
    const zeroProduct = toProduct(zeroListing, "merchant-1");
    const legacyProduct = toProduct(legacyListing, "merchant-1");

    expect(zeroProduct.agentFee).toBe(0);
    expect(zeroProduct.agentFeeDisplayKobo).toBe(0);
    expect(zeroProduct.inspectionFee).toBe(0);
    expect(zeroProduct.inspectionFeeDisplayKobo).toBe(0);
    expect(legacyProduct.agentFee).toBe(10000);
    expect(legacyProduct.agentFeeDisplayKobo).toBeUndefined();
    expect(legacyProduct.inspectionFee).toBe(2500);
    expect(legacyProduct.inspectionFeeDisplayKobo).toBeUndefined();
  });
});
