import type { Product, Vendor } from "./types";

export interface CategoryGroup<T extends CategoryCapableProduct> {
  name: string;
  slug: string;
  products: T[];
}

export type CategoryCapableProduct = Pick<
  Product,
  "category" | "name" | "description" | "bedrooms" | "inspectionFee" | "agentFee"
>;

export type CategoryCapableVendor = Pick<
  Vendor,
  "role" | "profileType" | "categoryBadge"
>;

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

export function slugifyCategory(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatCategoryNameFromSlug(slug: string): string {
  return (
    decodeURIComponent(slug || "")
      .replace(/-and-/gi, " & ")
      .replace(/-/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
      .trim() || "Category"
  );
}

export function isPropertyListing(
  product: Pick<
    Product,
    "category" | "bedrooms" | "inspectionFee" | "agentFee"
  >
): boolean {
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
    (typeof product.inspectionFee === "number" && product.inspectionFee > 0) ||
    (typeof product.agentFee === "number" && product.agentFee > 0)
  );
}

export function isAgentProfile(
  vendor?: CategoryCapableVendor | null,
  products?: Array<
    Pick<Product, "category" | "bedrooms" | "inspectionFee" | "agentFee">
  >
): boolean {
  if (vendor?.profileType === "agent") return true;
  if (vendor?.profileType === "vendor") return false;

  const roleText = `${vendor?.role ?? ""} ${vendor?.categoryBadge ?? ""}`;
  const mentionsAgent = /\b(agent|realtor|real estate|property manager)\b/i.test(
    roleText
  );
  const mentionsVendor = /\bvendor\b/i.test(roleText);
  if (mentionsAgent && !mentionsVendor) return true;

  if (products && products.length > 0 && products.every(isPropertyListing)) {
    return true;
  }

  return false;
}

export function extractBedroomCount(
  product: Pick<Product, "category" | "name" | "description" | "bedrooms">
): number | null {
  if (typeof product.bedrooms === "number" && product.bedrooms > 0) {
    return Math.floor(product.bedrooms);
  }

  const sources = [product.category, product.name, product.description];
  for (const text of sources) {
    if (!text) continue;
    const digitMatch = text.match(/\b(\d+)\s*[-\s]?\s*bed(?:room)?s?\b/i);
    if (digitMatch) {
      const parsed = Number.parseInt(digitMatch[1], 10);
      if (Number.isFinite(parsed) && parsed > 0 && parsed <= 20) {
        return parsed;
      }
    }
    const wordMatch = text.match(
      /\b(one|two|three|four|five|six|seven|eight|nine|ten)\s*[-\s]?\s*bed(?:room)?s?\b/i
    );
    if (wordMatch) {
      const parsed = WORD_NUMBERS[wordMatch[1].toLowerCase()];
      if (parsed) return parsed;
    }
  }

  return null;
}

export function getBedroomCategoryLabel(
  product: Pick<Product, "category" | "name" | "description" | "bedrooms">
): string {
  const bedrooms = extractBedroomCount(product);
  if (bedrooms !== null) {
    return `${bedrooms} Bedroom`;
  }

  const combined = `${product.category} ${product.name} ${product.description}`.toLowerCase();
  if (
    combined.includes("studio") ||
    combined.includes("self contain") ||
    combined.includes("self-contain") ||
    combined.includes("mini flat")
  ) {
    return "Studio & Self-Contain";
  }

  return "Other Properties";
}

export function getListingDisplayCategory(
  product: CategoryCapableProduct,
  isAgent: boolean
): string {
  if (isAgent) {
    return getBedroomCategoryLabel(product);
  }
  return (product.category || "Other").trim() || "Other";
}

function getBedroomSortWeight(label: string): number {
  const match = label.match(/^(\d+)\s+Bedroom$/i);
  if (match) return Number.parseInt(match[1], 10);
  if (/studio/i.test(label)) return 0;
  return 999;
}

export function groupProductsByCategory<T extends CategoryCapableProduct>(
  products: T[],
  vendor?: CategoryCapableVendor | null
): CategoryGroup<T>[] {
  if (!products || products.length === 0) return [];

  const isAgent = isAgentProfile(vendor, products);
  const map = new Map<string, CategoryGroup<T>>();

  for (const product of products) {
    const rawName = getListingDisplayCategory(product, isAgent);
    const slug = slugifyCategory(rawName) || "other";
    const existing = map.get(slug);
    if (existing) {
      existing.products.push(product);
    } else {
      map.set(slug, {
        name: rawName,
        slug,
        products: [product],
      });
    }
  }

  // Filter defensively so empty categories are never returned
  const groups = Array.from(map.values()).filter((g) => g.products.length > 0);

  if (isAgent) {
    groups.sort(
      (a, b) => getBedroomSortWeight(a.name) - getBedroomSortWeight(b.name)
    );
  }

  return groups;
}

export function findCategoryBySlug<T extends CategoryCapableProduct>(
  products: T[],
  slugParam: string,
  vendor?: CategoryCapableVendor | null
): CategoryGroup<T> | null {
  const normalizedTarget = slugifyCategory(decodeURIComponent(slugParam || ""));
  if (!normalizedTarget) return null;

  const groups = groupProductsByCategory(products, vendor);
  return groups.find((g) => g.slug === normalizedTarget) ?? null;
}
