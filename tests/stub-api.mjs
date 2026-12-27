// Stub backend implementing the public storefront DTO contract (for local/manual verification).
// Run: node tests/stub-api.mjs   (listens on STUB_PORT, default 4100)
import { createServer } from "node:http";

const merchant = {
  id: "merchant-1",
  displayName: "Amara Okafor",
  username: "amara",
  profilePicture: "https://placehold.co/160x160/248740/ffffff/png?text=A",
  category: "Fashion",
  rating: 4.8,
  ratingCount: 12,
  followerCount: 40,
  dealsCount: 9,
  isVerified: true,
  listingsCount: 2,
};

const bag = {
  id: "01900000-0000-7000-8000-000000000001",
  slug: "handmade-leather-bag",
  type: "PRODUCT",
  title: "Handmade Leather Bag",
  description: "Full-grain leather tote, handmade in Nigeria. Fits a 14-inch laptop.",
  thumbnail: "https://placehold.co/800x600/248740/ffffff/png?text=Bag",
  media: ["https://placehold.co/800x600/248740/ffffff/png?text=Bag"],
  category: "Fashion",
  location: "Sabo, Auchi",
  details: { kind: "PRODUCT", name: "Handmade Leather Bag", price: 30000000, platformFee: 900000, displayPrice: 30900000, platformFeeRatePercent: 3, condition: "NEW", quantity: 3 },
  createdAt: "2026-12-01T00:00:00.000Z",
};

const flat = {
  id: "01900000-0000-7000-8000-000000000002",
  slug: "sunny-2-bedroom-flat",
  type: "PROPERTY",
  title: "Sunny 2 Bedroom Flat",
  description: "Bright self-contained flat close to campus.",
  thumbnail: "https://placehold.co/800x600/1f2937/ffffff/png?text=Flat",
  media: ["https://placehold.co/800x600/1f2937/ffffff/png?text=Flat"],
  category: "Property",
  location: "Sabo, Auchi",
  details: {
    kind: "PROPERTY",
    name: "Sunny 2 Bedroom Flat",
    rent: 12000000,
    rentForTwo: null,
    duration: "per year",
    amenities: ["Running water", "24/7 Security"],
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
  },
  createdAt: "2026-12-02T00:00:00.000Z",
};

const listings = [bag, flat];

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const m = url.pathname.match(/^\/api\/v1\/public\/storefronts\/([^/]+)(?:\/listings(?:\/([^/]+))?)?$/);
  if (!m) return send(404, { success: false, message: "not found" });
  const [, username, slugOrId] = m;
  if (username !== "amara") return send(404, { success: false, message: "storefront not found" });
  if (!slugOrId && !url.pathname.endsWith("/listings")) return send(200, { success: true, data: merchant });
  if (slugOrId) {
    const listing = listings.find((l) => l.slug === slugOrId || l.id === slugOrId);
    if (!listing) return send(404, { success: false, message: "listing not found" });
    return send(200, { success: true, data: { listing, merchant } });
  }
  const q = (url.searchParams.get("q") ?? "").toLowerCase();
  const filtered = q ? listings.filter((l) => l.title.toLowerCase().includes(q)) : listings;
  return send(200, {
    success: true,
    data: { data: filtered, page: 1, limit: 24, hasNext: false, total: filtered.length },
  });
});

const port = Number(process.env.STUB_PORT || 4100);
server.listen(port, () => console.log(`stub api on http://127.0.0.1:${port}`));
