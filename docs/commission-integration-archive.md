# Commission Integration Archive (Disconnected in Storefront Web)

This document preserves the exact backend API endpoints, request parameters, and response payload fields for Kova's percentage-based commission and fee-breakdown integration so it can be reconnected in `kova-web` in the future without backend changes.

**Current Status:** Disconnected in `lib/share/data.ts`. The storefront web app ignores all commission/fee-breakdown fields and displays only the raw `details.price`, `details.agentFee`, and `details.inspectionFee` values entered by vendors and agents.

## Preserved Backend Endpoints

All endpoints are read from `API_BASE_URL` (default `https://kova-api.onrender.com/api/v1` via `lib/share/data.ts`):

1. `GET /api/v1/posts/post/:postId`
   - **Params:** `postId` (UUID)
   - **Use:** Legacy share & post details resolution
2. `GET /api/v1/public/storefronts/:username/listings`
   - **Params:** `username` (path), `page`, `limit`, `q` (query)
   - **Use:** Storefront product/property listing feed & category views
3. `GET /api/v1/public/storefronts/:username/listings/:slugOrId`
   - **Params:** `username` (path), `slugOrId` (path)
   - **Use:** Storefront product/property details & shared link resolution
4. `GET /api/v1/public/merchants/:merchantId/posts`
   - **Params:** `merchantId` (path), `page`, `limit`, `q` (query)
   - **Use:** Merchant listings fallback

## Preserved Commission & Fee-Breakdown Payload Fields

### Product Pricing (`listing.details` / `post.details`)

```json
{
  "kind": "PRODUCT",
  "price": 1000000,
  "platformFee": 50000,
  "displayPrice": 1050000,
  "platformFeeRatePercent": 5
}
```

- `price`: Raw vendor-entered item price in kobo.
- `platformFee`: Calculated commission amount in kobo.
- `displayPrice`: Commission-inclusive total price in kobo (`price + platformFee`).
- `platformFeeRatePercent`: Percentage rate applied.

### Property Fee Breakdowns (`listing.details` / `post.details`)

```json
{
  "kind": "PROPERTY",
  "agentFee": 1000000,
  "agentFeeBreakdown": {
    "subtotalKobo": 1000000,
    "platformFeeKobo": 49000,
    "totalPayableKobo": 1049000,
    "ratePercent": 4.9,
    "currency": "NGN"
  },
  "inspectionFee": 250000,
  "inspectionFeeBreakdown": {
    "subtotalKobo": 250000,
    "platformFeeKobo": 12250,
    "totalPayableKobo": 262250,
    "ratePercent": 4.9,
    "currency": "NGN"
  }
}
```

## How to Reconnect

In `lib/share/data.ts`:
1. Restore `productPricing(details)` to compute `priceKobo = displayKobo ?? itemKobo` and return `priceBreakdown` when `displayKobo`, `feeKobo`, and `itemKobo` are present.
2. Restore `feeBreakdownTotalKobo(rawBreakdown, subtotalKobo)` for `agentFeeDisplayKobo` and `inspectionFeeDisplayKobo` in `parsePost` and `parsePublicListing`, and use `post.agentFeeDisplayKobo ?? post.agentFee` and `post.inspectionFeeDisplayKobo ?? post.inspectionFee` in `postFacts`.
