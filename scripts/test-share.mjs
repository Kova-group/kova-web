import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

// Exercise the TypeScript data boundary without Next, a server, or live API data.
// Each test gets fresh modules and a fetch stub; React cache is render-scoped.
function loadShareModules(fetchStub = () => { throw new Error("Unexpected fetch"); }) {
  const modules = new Map();
  function load(name) {
    if (name === "react") return { cache: (fn) => fn };
    if (modules.has(name)) return modules.get(name).exports;
    assert.ok(name.startsWith("@/lib/"));
    const filename = resolve(`${name.slice(2)}.ts`);
    const source = readFileSync(filename, "utf8");
    const compiled = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const loadedModule = { exports: {} };
    modules.set(name, loadedModule);
    runInNewContext(compiled, {
      module: loadedModule,
      exports: loadedModule.exports,
      require: load,
      URL,
      URLSearchParams,
      AbortSignal,
      process: { env: {} },
      fetch: fetchStub,
    }, { filename });
    return loadedModule.exports;
  }
  return { data: load("@/lib/share/data"), navigation: load("@/lib/share/navigation"), subdomains: load("@/lib/share/subdomains") };
}

function loadAnalyticsModule(env = {}) {
  const filename = resolve("lib/analytics.ts");
  const source = readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loadedModule = { exports: {} };
  const has = (key) => Object.prototype.hasOwnProperty.call(env, key);
  const context = {
    module: loadedModule,
    exports: loadedModule.exports,
    process: { env: env.processEnv ?? { NEXT_PUBLIC_KOVA_API_BASE_URL: "https://staging.example/api/v1/" } },
    window: has("window") ? env.window : {},
    navigator: has("navigator") ? env.navigator : { sendBeacon: () => true },
    fetch: env.fetch ?? (() => { throw new Error("Unexpected fetch"); }),
    Blob,
    Response,
    URL,
    URLSearchParams,
    Uint8Array,
    queueMicrotask,
    crypto: globalThis.crypto,
    console,
  };
  runInNewContext(compiled, context, { filename });
  return loadedModule.exports;
}

const flushMicrotasks = () => new Promise((resolve) => setTimeout(resolve, 0));

const merchantId = "019e85a3-632f-753b-9121-31c53afa9cb1";
const postId = "019eee7c-1a65-72cb-abd5-36643c38c2b8";
const secondPostId = "019eee7c-1a65-72cb-abd5-36643c38c2b9";
const image = `https://minio.kovadml.com/media/images/${postId}`;
const video = `https://minio.kovadml.com/media/videos/${postId}`;
const json = (data, status = 200) => new Response(JSON.stringify({ success: true, data }), {
  status,
  headers: { "Content-Type": "application/json" },
});
const product = {
  id: postId, type: "PRODUCT", category: "Phones", location: "Auchi",
  media: [image, video, image, "https://example.org/fake.jpg"],
  details: { name: "Phone", price: 30000000, condition: "FAIRLY_USED", quantity: 0 },
};
const storefront = {
  id: merchantId,
  displayName: "Freddie's Shop",
  username: "freddie_shop",
  profilePicture: null,
  category: "Phones",
  rating: 4.8,
  followerCount: 5,
  dealsCount: 2,
  isVerified: true,
  listingsCount: 7,
};
const publicListing = {
  id: postId,
  slug: "phone-deal",
  type: "PRODUCT",
  title: "Phone",
  description: "Clean phone",
  thumbnail: image,
  media: [image, video],
  category: "Phones",
  location: "Auchi",
  details: {
    kind: "PRODUCT",
    name: "Phone",
    price: 1000000,
    platformFee: 50000,
    displayPrice: 1050000,
    platformFeeRatePercent: 5,
    condition: "FAIRLY_USED",
    quantity: 2,
  },
};
const propertyFeeDetails = {
  kind: "PROPERTY",
  name: "Apartment",
  rent: 20000000,
  duration: "yearly",
  type: "RENT",
  amenities: [],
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
  cautionFee: 300000,
};
const publicPropertyListing = {
  ...publicListing,
  slug: "apartment-deal",
  type: "PROPERTY",
  title: "Apartment",
  details: propertyFeeDetails,
};
const mediaHead = () => new Response(null, { status: 200, headers: { "Content-Type": "image/jpeg" } });

test("showroom queries clamp invalid pages and bound searches", () => {
  const { navigation } = loadShareModules();
  assert.equal(navigation.parseShowroomQuery({ page: "-1" }).page, 1);
  assert.equal(navigation.parseShowroomQuery({ page: "1.5" }).page, 1);
  assert.equal(navigation.parseShowroomQuery({ page: "999999" }).page, 10000);
  assert.equal(navigation.parseShowroomQuery({ q: " a ", page: "2" }).q, "a");
  assert.equal(navigation.parseShowroomQuery({ q: "x".repeat(200) }).q.length, 120);
});

test("return links preserve only local same-merchant search/page context", () => {
  const { navigation } = loadShareModules();
  const path = `/share/seller/${merchantId}/`;
  assert.equal(navigation.showroomReturnPath(`${path}?q=Phone&page=2&bad=value`, merchantId), `${path}?q=Phone&page=2`);
  for (const from of ["https://evil.example/", "//evil.example/", `/share/seller/other/`, `/share/product/${merchantId}/`, "/share/seller/%2F/"]) {
    assert.equal(navigation.showroomReturnPath(from, merchantId), null);
  }
});

test("search and category return links preserve only validated merchant context", () => {
  const { navigation } = loadShareModules();
  const category = "Phones & Accessories";
  const search = navigation.showroomSearchPath("seller", merchantId, { q: "Phone", page: 2 }, category);
  assert.equal(search, `/share/seller/${merchantId}/search/?category=Phones+%26+Accessories&q=Phone&page=2`);
  assert.equal(navigation.showroomReturnPath(`${search}&bad=value`, merchantId), search);
  const categoryPath = navigation.showroomCategoryPath("seller", merchantId, category, 3);
  assert.equal(categoryPath, `/share/seller/${merchantId}/category/Phones%20%26%20Accessories/?page=3`);
  assert.equal(navigation.showroomReturnPath(`${categoryPath}&q=ignored`, merchantId), categoryPath);
  for (const path of [
    `/share/product/${merchantId}/search/`,
    `/share/seller/wrong/search/`,
    `/share/seller/${merchantId}/category/%ZZ/`,
    `/share/seller/${merchantId}/search/extra/`,
    `https://evil.example${search}`,
  ]) assert.equal(navigation.showroomReturnPath(path, merchantId), null);
  assert.equal(navigation.parseShowroomCategory([category]), null);
  assert.equal(navigation.parseShowroomCategory(".."), null);
  assert.equal(navigation.parseShowroomCategory("x".repeat(121)), null);
  assert.equal(navigation.parseShowroomCategory("Phones\n"), null);
  assert.equal(navigation.parseShowroomCategory(" Home   Appliances "), "Home Appliances");
  assert.equal(navigation.parseShowroomCategorySegment("Phones%20%26%20Accessories"), category);
  assert.equal(navigation.parseShowroomCategorySegment("Home Appliances"), "Home Appliances");
  assert.equal(navigation.parseShowroomCategorySegment("%ZZ"), null);
});

test("subdomains accept only a single safe username under the trusted root", () => {
  const { subdomains } = loadShareModules();
  assert.equal(subdomains.merchantUsernameFromHost("Freddie.KovaDml.com"), "freddie");
  assert.equal(subdomains.merchantUsernameFromHost("freddie_shop.kovadml.com"), "freddie_shop");
  assert.equal(subdomains.merchantUsernameFromHost("freddie.kovadml.com.:443"), "freddie");
  assert.equal(subdomains.merchantUsernameFromHost("freddie.localhost:3000", true), "freddie");
  assert.equal(subdomains.merchantUsernameFromHost("freddie.localhost:3000", false), null);
  assert.equal(subdomains.merchantUsernameFromHost("bad_name.kovadml.com"), "bad_name");
  assert.equal(subdomains.merchantUsernameFromHost("xn--abc.kovadml.com"), "xn--abc");
  for (const host of [null, "kovadml.com", "www.kovadml.com", "api.kovadml.com", "minio.kovadml.com", "admin.kovadml.com",
    "kova.kovadml.com", "support.kovadml.com", "ab.kovadml.com", `${"a".repeat(31)}.kovadml.com`,
    "freddie.kovadml.com.evil.example", "a.freddie.kovadml.com", "freddie.vercel.app", "evil.example",
    "-freddie.kovadml.com", "freddie-.kovadml.com", "freddie..kovadml.com",
    "https://freddie.kovadml.com", "evil@freddie.kovadml.com", "freddie.kovadml.com,evil.example"]) {
    assert.equal(subdomains.merchantUsernameFromHost(host), null, host);
  }
  assert.equal(subdomains.merchantSubdomainUsername("freddie"), "freddie");
  assert.equal(subdomains.merchantSubdomainUsername("  Freddie_Shop  "), "freddie_shop");
  assert.equal(subdomains.merchantSubdomainUsername("ＦＲＥＤＤＩＥ"), "freddie");
  assert.equal(subdomains.merchantSubdomainUsername("administered"), "administered");
  assert.equal(subdomains.merchantSubdomainUsername("a_b"), "a_b");
  assert.equal(subdomains.merchantSubdomainUsername("a".repeat(30)), "a".repeat(30));
  for (const username of ["ab", "a".repeat(31), "freddie.store", "freddie store", "@freddie", "-freddie",
    "freddie-", "1freddie", "www", "api", "admin", "kova", "support", "null", "p", ""]) {
    assert.equal(subdomains.merchantSubdomainUsername(username), null, username);
  }
});

test("host rewrites preserve clean showroom, search, category and detail paths without catching assets", () => {
  const { subdomains } = loadShareModules();
  const host = "freddie.kovadml.com";
  for (const path of ["/", "/search/", "/category/Phones%20%26%20Accessories/", `/share/product/${postId}/`, `/share/property/${postId}/`]) {
    assert.equal(subdomains.merchantSubdomainRewrite(host, path), `/merchant-site/freddie${path}`);
    assert.equal(subdomains.merchantSubdomainRewrite("www.kovadml.com", path), null);
  }
  assert.equal(subdomains.merchantSubdomainRewrite("freddie_shop.kovadml.com", "/search/"), "/merchant-site/freddie_shop/search/");
  for (const path of ["/api/share-media/", "/api/og/share/seller/id/", "/_next/static/chunk.js", "/brand/kova.png", "/privacy/",
    "/.well-known/assetlinks.json", "/.well-known/apple-app-site-association", "/icon.png", "/robots.txt", "/sitemap.xml",
    `/share/seller/${merchantId}/`, "/merchant-site/freddie/", "/search/extra/", "/category/Phones/extra/"]) {
    assert.equal(subdomains.merchantSubdomainRewrite(host, path), null, path);
  }
  assert.equal(subdomains.parseMerchantSubdomainPage().view, "showroom");
  assert.equal(subdomains.parseMerchantSubdomainPage(["search"]).view, "search");
  assert.equal(subdomains.parseMerchantSubdomainPage(["category", "Phones%20%26%20Accessories"]).category, "Phones & Accessories");
  assert.equal(subdomains.parseMerchantSubdomainPage(["share", "product", postId]).id, postId);
  for (const path of [["search", "extra"], ["category", "%ZZ"], ["share", "seller", merchantId], ["share", "product", ".."], ["unknown"]]) {
    assert.equal(subdomains.parseMerchantSubdomainPage(path), null);
  }
});

test("subdomain navigation stays short while ID-bound detail returns stay merchant-validated", () => {
  const { navigation } = loadShareModules();
  const query = { q: "Phone", page: 2 };
  assert.equal(navigation.showroomPath("seller", merchantId, query, "/"), "/?q=Phone&page=2");
  assert.equal(navigation.showroomSearchPath("seller", merchantId, query, "Phones", "/"), "/search/?category=Phones&q=Phone&page=2");
  assert.equal(navigation.showroomCategoryPath("seller", merchantId, "Phones & Accessories", 2, "/"), "/category/Phones%20%26%20Accessories/?page=2");
  const canonical = navigation.showroomSearchPath("showroom", merchantId, query, "Phones");
  assert.equal(navigation.showroomReturnPath(canonical, merchantId, "/"), "/search/?category=Phones&q=Phone&page=2");
  assert.equal(navigation.showroomReturnPath(navigation.showroomCategoryPath("seller", merchantId, "Phones"), merchantId, "/"), "/category/Phones/");
  assert.equal(navigation.showroomReturnPath(`/share/seller/${merchantId}/`, merchantId, "/"), "/");
  for (const value of ["/search/?q=Phone", `/share/seller/other/`, `https://evil.example${canonical}`, `//evil.example${canonical}`]) {
    assert.equal(navigation.showroomReturnPath(value, merchantId, "/"), null);
  }
});

test("storefront profile reads one username endpoint and listings kind", async () => {
  const requests = [];
  const { data } = loadShareModules(async (url) => {
    const raw = String(url);
    requests.push(raw);
    if (raw.includes("/public/storefronts/freddie_shop/listings?page=1&limit=1")) {
      return json({ data: [publicListing], page: 1, limit: 1, hasNext: false, total: 1 });
    }
    if (raw.endsWith("/public/storefronts/freddie_shop")) return json(storefront);
    throw new Error(`Unexpected request: ${raw}`);
  });
  const result = await data.getStorefront("  FREDDIE_SHOP  ");
  assert.equal(result.status, "ok");
  assert.equal(result.merchant.id, merchantId);
  assert.equal(result.merchant.username, "freddie_shop");
  assert.equal(result.merchant.handle, "@freddie_shop");
  assert.equal(result.merchant.title, "Freddie's Shop");
  assert.equal(result.merchant.kind, "showroom");
  assert.equal(result.merchant.isVerified, true);
  assert.equal(result.merchant.eyebrow, "Seller");
  assert.equal(result.merchant.facts.find((fact) => fact.label === "Posts").value, "7");
  assert.equal(requests.length, 2);
  assert.ok(requests.every((url) => !url.includes("/public/merchants?")));
  assert.ok(requests.every((url) => !url.includes("/review")));
  assert.equal(requests.filter((url) => url.endsWith("/public/storefronts/freddie_shop")).length, 1);
});

test("storefront profile rejects mismatched usernames and invalid input before any fetch", async () => {
  const invalid = loadShareModules(async () => { throw new Error("Must not fetch"); });
  for (const username of ["www", "ab", "kova", "p", "bad name", "a".repeat(31)]) {
    const result = await invalid.data.getStorefront(username);
    assert.equal(result.status, "unavailable");
    assert.equal(result.reason, "invalid");
  }
  let calls = 0;
  const mismatched = loadShareModules(async () => {
    calls += 1;
    return json({ ...storefront, username: "other_shop" });
  });
  const result = await mismatched.data.getStorefront("freddie_shop");
  assert.equal(result.status, "unavailable");
  assert.equal(result.reason, "not_found");
  assert.equal(calls, 1);
});

test("storefront reads map 400/404/500 without retrying", async () => {
  for (const [status, reason] of [[400, "invalid"], [422, "invalid"], [404, "not_found"], [410, "not_found"], [500, "error"], [503, "error"]]) {
    let calls = 0;
    const { data } = loadShareModules(async () => {
      calls += 1;
      return new Response("{}", { status });
    });
    const profile = await data.getStorefront("freddie_shop");
    assert.equal(profile.status, "unavailable");
    assert.equal(profile.reason, reason);
    assert.equal(calls, 1);
    const listing = await data.getStorefrontListing("freddie_shop", "phone-deal");
    assert.equal(listing.status, "unavailable");
    assert.equal(listing.reason, reason);
    assert.equal(calls, 2);
  }
  for (const payload of [
    {},
    { ...storefront, isVerified: undefined },
    { ...storefront, username: "BAD NAME" },
  ]) {
    const { data } = loadShareModules(async () => json(payload));
    assert.equal((await data.getStorefront("freddie_shop")).reason, "error");
  }
  const malformed = loadShareModules(async () => new Response("not json", { status: 200 }));
  assert.equal((await malformed.data.getStorefront("freddie_shop")).reason, "error");
});

test("storefront listing resolves slugs to the real UUID with price breakdown", async () => {
  const requests = [];
  const { data } = loadShareModules(async (url, options = {}) => {
    if (options.method === "HEAD") return mediaHead();
    const raw = String(url);
    requests.push(raw);
    if (raw.endsWith("/public/storefronts/freddie_shop/listings/phone-deal")) {
      return json({ listing: publicListing, merchant: storefront });
    }
    throw new Error(`Unexpected request: ${raw}`);
  });
  const result = await data.getStorefrontListing("freddie_shop", "phone-deal", "product");
  assert.equal(result.status, "ok");
  assert.equal(result.post.id, postId);
  assert.equal(result.post.kind, "product");
  assert.equal(result.post.canonicalUrl, `https://www.kovadml.com/share/product/${postId}`);
  assert.equal(result.post.appUrl, `https://www.kovadml.com/share/product/${postId}`);
  assert.equal(result.post.price, "₦10,500");
  assert.equal(result.post.priceNgn, "NGN 10,500");
  assert.equal(result.post.priceBreakdown.itemPrice, "₦10,000");
  assert.equal(result.post.priceBreakdown.platformFee, "₦500");
  assert.equal(result.post.priceBreakdown.total, "₦10,500");
  assert.equal(result.post.priceBreakdown.feeRatePercent, 5);
  assert.equal(result.post.priceBreakdown.hasFee, true);
  assert.equal(result.post.merchantId, merchantId);
  assert.equal(result.merchant.id, merchantId);
  assert.equal(result.merchant.username, "freddie_shop");
  assert.equal(result.merchant.isVerified, true);
  assert.equal(result.post.image.url, image);
  assert.equal(result.post.videoCount, 1);
  assert.equal(requests.filter((url) => url.endsWith("/listings/phone-deal")).length, 1);
  assert.ok(requests.every((url) => !url.includes("/public/merchants")));
});

test("storefront listing accepts UUID lookups and enforces merchant ownership and kind", async () => {
  const requests = [];
  const { data } = loadShareModules(async (url, options = {}) => {
    if (options.method === "HEAD") return mediaHead();
    const raw = String(url);
    requests.push(raw);
    if (raw.includes(`/public/storefronts/freddie_shop/listings/${postId}`)) {
      return json({ listing: publicListing, merchant: storefront });
    }
    throw new Error(`Unexpected request: ${raw}`);
  });
  const result = await data.getStorefrontListing("freddie_shop", postId);
  assert.equal(result.status, "ok");
  assert.equal(result.post.id, postId);
  assert.equal(result.post.kind, "product");
  assert.equal(requests.filter((url) => url.includes("/listings/")).length, 1);

  const wrongKind = loadShareModules(async (url, options = {}) => {
    if (options.method === "HEAD") return mediaHead();
    return json({ listing: publicListing, merchant: storefront });
  });
  const kindResult = await wrongKind.data.getStorefrontListing("freddie_shop", "phone-deal", "property");
  assert.equal(kindResult.status, "unavailable");
  assert.equal(kindResult.reason, "not_found");

  let mismatchCalls = 0;
  const mismatched = loadShareModules(async () => {
    mismatchCalls += 1;
    return json({ listing: publicListing, merchant: { ...storefront, username: "other_shop" } });
  });
  const mismatchResult = await mismatched.data.getStorefrontListing("freddie_shop", "phone-deal");
  assert.equal(mismatchResult.status, "unavailable");
  assert.equal(mismatchResult.reason, "not_found");
  assert.equal(mismatchCalls, 1);

  const invalid = loadShareModules(async () => { throw new Error("Must not fetch"); });
  assert.equal((await invalid.data.getStorefrontListing("www", "phone-deal")).reason, "invalid");
  assert.equal((await invalid.data.getStorefrontListing("freddie_shop", "bad id")).reason, "invalid");
});

test("storefront listing payloads without fee fields fall back to a plain price", async () => {
  for (const details of [
    { kind: "PRODUCT", name: "Phone", price: 1234500, condition: "NEW", quantity: 1 },
    { kind: "PRODUCT", name: "Phone", price: 1000000, platformFee: 50000, condition: "NEW", quantity: 1 },
  ]) {
    const { data } = loadShareModules(async (url, options = {}) => {
      if (options.method === "HEAD") return mediaHead();
      const raw = String(url);
      if (raw.includes("/listings/")) return json({ listing: { ...publicListing, details }, merchant: storefront });
      throw new Error(`Unexpected request: ${raw}`);
    });
    const result = await data.getStorefrontListing("freddie_shop", "phone-deal");
    assert.equal(result.status, "ok");
    assert.equal(result.post.priceBreakdown, null);
    assert.equal(result.post.price, details.price === 1234500 ? "₦12,345" : "₦10,000");
  }
});

test("storefront listings feed sends one bounded search request with nullable slugs", async () => {
  const requests = [];
  const zeroFee = {
    ...publicListing,
    id: secondPostId,
    slug: null,
    details: { ...publicListing.details, price: 2000000, platformFee: 0, displayPrice: 2000000, platformFeeRatePercent: 0 },
  };
  const { data } = loadShareModules(async (url) => {
    requests.push(String(url));
    return json({ data: [publicListing, zeroFee], page: 2, limit: 20, hasNext: true, total: 2 });
  });
  const result = await data.getMerchantListings("freddie_shop", 2, " Phone ");
  assert.equal(result.status, "ok");
  assert.equal(requests.length, 1);
  assert.match(requests[0], /\/public\/storefronts\/freddie_shop\/listings\?page=2&limit=20&q=Phone$/);
  assert.equal(result.posts[0].id, postId);
  assert.equal(result.posts[0].slug, "phone-deal");
  assert.equal(result.posts[0].price, "₦10,500");
  assert.equal(result.posts[0].priceBreakdown.hasFee, true);
  assert.equal(result.posts[1].slug, null);
  assert.equal(result.posts[1].price, "₦20,000");
  assert.equal(result.posts[1].priceBreakdown.hasFee, false);
  assert.equal(result.hasNext, true);
  const invalid = loadShareModules(async () => { throw new Error("Must not fetch"); });
  assert.equal((await invalid.data.getMerchantListings("www")).status, "error");
});

test("storefront category listings scan the username feed", async () => {
  const requests = [];
  const { data } = loadShareModules(async (url) => {
    requests.push(String(url));
    const page = Number(new URL(url).searchParams.get("page"));
    return json({
      data: page === 1
        ? Array.from({ length: 50 }, (_, i) => ({ ...publicListing, id: `other-${i}`, category: "Appliances" }))
        : Array.from({ length: 2 }, (_, i) => ({ ...publicListing, id: `phone-${i}`, category: "Phones" })),
      hasNext: page === 1,
    });
  });
  const result = await data.getStorefrontCategoryListings("freddie_shop", "Phones", 1, "Phone");
  assert.equal(result.status, "ok");
  assert.equal(result.posts.length, 2);
  assert.equal(requests.length, 2);
  assert.ok(requests.every((url) => url.includes("/public/storefronts/freddie_shop/listings?") && url.includes("limit=50&q=Phone")));
});

test("storefront list and detail reads never retry transient failures", async () => {
  let listCalls = 0;
  const list = loadShareModules(async () => { listCalls += 1; return json({}, 500); });
  assert.equal((await list.data.getMerchantListings("freddie_shop")).status, "error");
  assert.equal(listCalls, 1);

  let detailCalls = 0;
  const detail = loadShareModules(async () => { detailCalls += 1; return json({}, 503); });
  assert.equal((await detail.data.getStorefrontListing("freddie_shop", "phone-deal")).reason, "error");
  assert.equal(detailCalls, 1);

  let scanCalls = 0;
  const scan = loadShareModules(async () => { scanCalls += 1; return json({}, 503); });
  assert.equal((await scan.data.getStorefrontCategoryListings("freddie_shop", "Phones")).status, "error");
  assert.equal(scanCalls, 1);
});

test("kobo formatting retains fractional amounts", () => {
  const { data } = loadShareModules();
  assert.equal(data.formatKobo(30000000), "₦300,000");
  assert.equal(data.formatKobo(12345), "₦123.45");
});

test("legacy cards use one paginated search request, safe media, and actual quantities", async () => {
  const requests = [];
  const { data } = loadShareModules(async (url) => {
    requests.push(url);
    return json({ data: [product], hasNext: true });
  });
  const result = await data.getMerchantPosts(merchantId, 2, " Phone ");
  assert.equal(result.status, "ok");
  assert.equal(requests.length, 1);
  assert.match(requests[0], /page=2&limit=20&q=Phone$/);
  assert.equal(result.posts[0].slug, null);
  assert.equal(result.posts[0].price, "₦300,000");
  assert.equal(result.posts[0].priceBreakdown, null);
  assert.equal(result.posts[0].condition, "Fairly Used");
  assert.equal(result.posts[0].quantity, 0);
  assert.equal(result.posts[0].media.length, 2);
  assert.equal(result.posts[0].media[1].type, "video");
  assert.equal(result.hasNext, true);
});

test("malformed post pages are failures, not fabricated empty showrooms", async () => {
  for (const payload of [{ data: [{ id: "bad" }] }, {}, { data: "bad" }]) {
    const { data } = loadShareModules(async () => json(payload));
    assert.equal((await data.getMerchantPosts(merchantId)).status, "error");
  }
  const { data } = loadShareModules(async () => new Response(JSON.stringify({ success: false, data: { data: [] } })));
  assert.equal((await data.getMerchantPosts(merchantId)).status, "error");
});

test("empty pages do not perpetuate a stale hasNext value", async () => {
  const { data } = loadShareModules(async () => json({ data: [], hasNext: true }));
  const result = await data.getMerchantPosts(merchantId);
  assert.equal(result.status, "ok");
  assert.equal(result.posts.length, 0);
  assert.equal(result.hasNext, false);
});

test("legacy category pages reach matches after the first upstream page and retain search scope", async () => {
  const requests = [];
  const { data } = loadShareModules(async (url) => {
    requests.push(url);
    const page = Number(new URL(url).searchParams.get("page"));
    const posts = page === 1
      ? Array.from({ length: 50 }, (_, i) => ({ ...product, id: `other-${i}`, category: "Appliances" }))
      : Array.from({ length: 3 }, (_, i) => ({ ...product, id: `phone-${i}` }));
    return json({ data: posts, hasNext: page === 1 });
  });
  const result = await data.getMerchantCategoryPosts(merchantId, "Phones", 1, " Phone ");
  assert.equal(result.status, "ok");
  assert.equal(result.posts.length, 3);
  assert.equal(result.hasNext, false);
  assert.equal(requests.length, 2);
  assert.ok(requests.every(url => url.includes(`/public/merchants/${merchantId}/posts?`) && url.includes("limit=50&q=Phone")));
  assert.equal(result.posts[0].id, "phone-0");
});

test("legacy category pagination counts matching posts, not mixed upstream pages", async () => {
  const { data } = loadShareModules(async (url) => {
    const page = Number(new URL(url).searchParams.get("page"));
    return json({
      data: Array.from({ length: page === 1 ? 50 : 30 }, (_, i) => ({
        ...product, id: `post-${page}-${i}`, category: i % 2 === 0 ? "Phones" : "Appliances",
      })),
      hasNext: page === 1,
    });
  });
  const first = await data.getMerchantCategoryPosts(merchantId, "Phones");
  const second = await data.getMerchantCategoryPosts(merchantId, "Phones", 2);
  assert.equal(first.posts.length, 20);
  assert.equal(first.hasNext, true);
  assert.equal(second.posts.length, 20);
  assert.equal(second.hasNext, false);
  const ids = [...first.posts, ...second.posts].map(post => post.id);
  assert.equal(new Set(ids).size, 40);
  assert.ok([...first.posts, ...second.posts].every(post => post.category === "Phones"));
});

test("legacy category scans fail honestly on partial failures, repeated pages, or work limits", async () => {
  for (const mode of ["failure", "repeated", "limit"]) {
    const { data } = loadShareModules(async (url) => {
      const page = Number(new URL(url).searchParams.get("page"));
      if (mode === "failure" && page > 1) return json({}, 503);
      return json({ data: [{ ...product, id: mode === "repeated" ? postId : `post-${page}`, category: "Other" }], hasNext: true });
    });
    assert.equal((await data.getMerchantCategoryPosts(merchantId, "Phones")).status, "error");
  }
  const { data } = loadShareModules();
  assert.equal((await data.getMerchantCategoryPosts("../bad", "Phones")).status, "error");
  assert.equal((await data.getMerchantCategoryPosts(merchantId, " ")).status, "error");
});

test("legacy merchant reads retry a transient failure once, but never invalid IDs", async () => {
  let calls = 0;
  const { data } = loadShareModules(async () => ++calls === 1 ? json({}, 503) : json({ data: [], hasNext: false }));
  assert.equal((await data.getMerchantPosts(merchantId)).status, "ok");
  assert.equal(calls, 2);
  const invalid = loadShareModules(async () => { throw new Error("Must not fetch"); });
  assert.equal((await invalid.data.getMerchantPosts("../../bad")).status, "error");
});

test("legacy post detail failures are not retried or counted twice", async () => {
  let calls = 0;
  const { data } = loadShareModules(async () => { calls += 1; return json({}, 503); });
  const result = await data.resolveShare("product", postId);
  assert.equal(result.status, "unavailable");
  assert.equal(calls, 1);
});

test("legacy merchant verification maps any active plan name to isVerified", async () => {
  for (const [planName, expected] of [["GOLD", true], ["ELITE ANNUALLY", true], ["STANDARD", true], ["BASIC", true], [null, false]]) {
    const requests = [];
    const { data } = loadShareModules(async (url) => {
      const raw = String(url);
      requests.push(raw);
      return json({ username: "merchant_shop", firstname: "Merchant", planName, postCount: 0 });
    });
    const result = await data.resolveShare("seller", merchantId);
    assert.equal(result.status, "ok");
    assert.equal(result.isVerified, expected);
    assert.equal(result.username, "merchant_shop");
    // Merchant detail only; never the listings feed or review endpoints.
    assert.equal(requests.length, 1);
    assert.ok(requests.every((url) => !url.includes("/posts") && !url.includes("/public/merchants?") && !url.includes("/review")));
  }
});

test("legacy post detail exposes fee breakdown without double-counting the platform fee", async () => {
  const { data } = loadShareModules(async (url) => {
    if (String(url).includes("/review")) throw new Error("Unexpected review request");
    return json({
      ...product,
      details: {
        name: "Phone", price: 1000000, platformFee: 50000, displayPrice: 1050000,
        platformFeeRatePercent: 5, condition: "NEW", quantity: 1,
      },
    });
  });
  const result = await data.resolveShare("product", postId);
  assert.equal(result.status, "ok");
  assert.equal(result.price, "₦10,500");
  assert.equal(result.priceBreakdown.itemPrice, "₦10,000");
  assert.equal(result.priceBreakdown.platformFee, "₦500");
  assert.equal(result.priceBreakdown.total, "₦10,500");
  assert.equal(result.priceBreakdown.feeRatePercent, 5);
  assert.equal(result.priceBreakdown.hasFee, true);
  assert.equal(result.price.includes("₦11,000"), false);
});

test("legacy property details show fee-inclusive agent and inspection totals", async () => {
  const { data } = loadShareModules(async () => json({
    ...product,
    type: "PROPERTY",
    merchantId,
    details: propertyFeeDetails,
  }));
  const result = await data.resolveShare("property", postId);
  assert.equal(result.status, "ok");
  assert.equal(result.price, "₦200,000 per year");
  assert.equal(result.fees.find((fee) => fee.label === "Agent fee").value, "₦10,490");
  assert.equal(result.fees.find((fee) => fee.label === "Inspection fee").value, "₦2,622.50");
  assert.equal(result.fees.find((fee) => fee.label === "Caution fee").value, "₦3,000");
  assert.equal(result.fees.some((fee) => fee.label.includes("commission")), false);
  assert.equal(result.metaDescription, "Agent Fee: ₦10,490 | Inspection Fee: ₦2,622.50");
});

test("storefront property details show fee-inclusive amounts from public fee breakdowns", async () => {
  const { data } = loadShareModules(async (url, options = {}) => {
    if (options.method === "HEAD") return mediaHead();
    if (String(url).endsWith("/public/storefronts/freddie_shop/listings/apartment-deal")) {
      return json({ listing: publicPropertyListing, merchant: storefront });
    }
    throw new Error(`Unexpected request: ${String(url)}`);
  });
  const result = await data.getStorefrontListing("freddie_shop", "apartment-deal", "property");
  assert.equal(result.status, "ok");
  assert.equal(result.post.fees.find((fee) => fee.label === "Agent fee").value, "₦10,490");
  assert.equal(result.post.fees.find((fee) => fee.label === "Inspection fee").value, "₦2,622.50");
  assert.equal(result.post.fees.find((fee) => fee.label === "Caution fee").value, "₦3,000");
});

test("legacy property fees fall back when fee breakdowns are missing or inconsistent", async () => {
  for (const details of [
    { ...propertyFeeDetails, agentFeeBreakdown: undefined, inspectionFeeBreakdown: undefined },
    {
      ...propertyFeeDetails,
      agentFeeBreakdown: { ...propertyFeeDetails.agentFeeBreakdown, subtotalKobo: 1 },
      inspectionFeeBreakdown: { ...propertyFeeDetails.inspectionFeeBreakdown, currency: "USD" },
    },
  ]) {
    const { data } = loadShareModules(async () => json({
      ...product,
      type: "PROPERTY",
      merchantId,
      details,
    }));
    const result = await data.resolveShare("property", postId);
    assert.equal(result.status, "ok");
    assert.equal(result.fees.find((fee) => fee.label === "Agent fee").value, "₦10,000");
    assert.equal(result.fees.find((fee) => fee.label === "Inspection fee").value, "₦2,500");
  }
});

test("video-only details keep real fees, duration and media without invented OG imagery", async () => {
  const { data } = loadShareModules(async () => json({
    ...product, type: "PROPERTY", merchantId, media: [video],
    details: { name: "Flat", rent: 10000000, duration: "per session", type: "RENT", agentFee: 0, inspectionFee: 500000, amenities: ["Water"] },
  }));
  const result = await data.resolveShare("property", postId);
  assert.equal(result.status, "ok");
  assert.equal(result.image, null);
  assert.equal(result.videoCount, 1);
  assert.equal(result.media[0].type, "video");
  assert.equal(result.price, "₦100,000 per session");
  assert.equal(result.fees.find((fee) => fee.label === "Agent fee").value, "₦0");
  assert.equal(result.fees.some((fee) => fee.label === "Caution fee"), false);
  assert.equal(result.priceBreakdown, null);
});

test("share resolution never requests or exposes reviews", async () => {
  const requests = [];
  const { data } = loadShareModules(async (url) => {
    const raw = String(url);
    requests.push(raw);
    if (raw.includes("/review")) throw new Error(`Unexpected review request: ${raw}`);
    if (raw.includes(`/posts/post/${postId}`)) return json({ ...product, ratingAvg: 4.8, ratingCount: 12 });
    return json({ username: "merchant", firstname: "Merchant", lastname: "Seller", planName: "GOLD", postCount: 3, dealsCount: 2, followersCount: 5, followingCount: 1, rating: 4.8, ratingCount: 12, category: "Phones" });
  });
  const post = await data.resolveShare("product", postId);
  assert.equal(post.status, "ok");
  assert.equal("reviews" in post, false);
  assert.equal("ratingAvg" in post, false);
  assert.equal("ratingCount" in post, false);
  const merchant = await data.resolveShare("seller", merchantId);
  assert.equal(merchant.status, "ok");
  assert.equal(merchant.facts.find((fact) => fact.label === "Rating").value, "4.8");
  assert.equal("reviews" in merchant, false);
  assert.equal("ratingAvg" in merchant, false);
  assert.equal("ratingCount" in merchant, false);
  assert.ok(requests.every((url) => !url.includes("/review")));
});

test("merchant share metadata never leaks the registered full name", async () => {
  const fullName = "John Michael Smith";
  const { data } = loadShareModules(async () => json({
    username: "johnsmith",
    firstname: "John Michael",
    lastname: "Smith",
    planName: "GOLD",
    category: "Phones & Accessories",
    postCount: 4,
  }));
  const withUsername = await data.resolveShare("seller", merchantId);
  assert.equal(withUsername.status, "ok");
  assert.equal(withUsername.handle, "@johnsmith");
  assert.equal(withUsername.metaTitle, "@johnsmith");
  assert.equal(withUsername.metaDescription, "4 products listed");
  assert.equal(withUsername.metaTitle.includes(fullName), false);
  assert.equal(withUsername.metaTitle.includes("John"), false);
  assert.equal(withUsername.metaTitle.includes("Smith"), false);
  assert.equal(withUsername.metaDescription.includes(fullName), false);
  assert.equal(withUsername.metaDescription.includes("John"), false);
  assert.equal(withUsername.metaDescription.includes("Smith"), false);
  assert.equal(withUsername.offerSummary.includes("John"), false);

  const withFollowers = loadShareModules(async () => json({
    username: "johnsmith",
    firstname: "John Michael",
    lastname: "Smith",
    planName: "GOLD",
    category: "Phones & Accessories",
    dealsCount: 3,
    postCount: 1,
    followersCount: 12,
  }));
  const followerProfile = await withFollowers.data.resolveShare("seller", merchantId);
  assert.equal(followerProfile.metaTitle, "@johnsmith");
  assert.equal(followerProfile.metaDescription, "3 deals completed · 1 product listed · 12 followers");

  const agentProfile = loadShareModules(async () => json({
    username: "agent_mike",
    firstname: "Michael",
    lastname: "Okafor",
    planName: "GOLD",
    category: "Real Estate",
    dealsCount: 1,
    postCount: 5,
    followersCount: 20,
  }));
  const agentResolved = await agentProfile.data.resolveShare("agent", merchantId);
  assert.equal(agentResolved.metaTitle, "@agent_mike");
  assert.equal(agentResolved.metaDescription, "1 deal completed · 5 property listings · 20 followers");

  const withoutUsername = loadShareModules(async () => json({
    firstname: "John Michael",
    lastname: "Smith",
    planName: "GOLD",
    category: "Phones & Accessories",
    postCount: 4,
  }));
  const noUser = await withoutUsername.data.resolveShare("seller", merchantId);
  assert.equal(noUser.status, "ok");
  assert.equal(noUser.metaTitle.includes("John"), false);
  assert.equal(noUser.metaTitle.includes("Smith"), false);
  assert.equal(noUser.metaDescription.includes("John"), false);
  assert.equal(noUser.metaDescription.includes("Smith"), false);
  assert.ok(noUser.metaTitle.includes("Kova Seller"));
});

test("property share metadata shows property type, price, and fees without agent name or platform branding", async () => {
  const { data } = loadShareModules(async (url, options = {}) => {
    if (options.method === "HEAD") return mediaHead();
    const raw = String(url);
    if (raw.includes(`/posts/post/${postId}`)) {
      return json({
        id: postId,
        type: "PROPERTY",
        merchantId,
        category: "3-Bedroom Flat",
        location: "Asaba, Delta State",
        description: "Spacious apartment with constant power and clean water.",
        media: [image],
        details: {
          name: "Luxury Flat",
          rent: 250000000,
          duration: "yearly",
          type: "RENT",
          agentFee: 25000000,
          inspectionFee: 500000,
        },
      });
    }
    return json({
      username: "agent_mike",
      firstname: "Michael",
      lastname: "Okafor",
      profilePicture: null,
    });
  });
  const prop = await data.resolveShare("property", postId);
  assert.equal(prop.status, "ok");
  assert.equal(prop.metaTitle, "3-Bedroom Flat for Rent – ₦2,500,000");
  assert.equal(prop.metaDescription, "Agent Fee: ₦250,000 | Inspection Fee: ₦5,000");
  assert.equal(prop.image.alt, "3-Bedroom Flat for Rent");
  assert.equal(prop.metaTitle.includes("Michael"), false);
  assert.equal(prop.metaTitle.includes("Okafor"), false);
  assert.equal(prop.metaTitle.includes("agent_mike"), false);
  assert.equal(prop.metaTitle.includes("Kova"), false);
  assert.equal(prop.metaDescription.includes("Michael"), false);
  assert.equal(prop.metaDescription.includes("Okafor"), false);
  assert.equal(prop.metaDescription.includes("agent_mike"), false);
  assert.equal(prop.metaDescription.includes("Kova"), false);
});

test("profile promotional share messages match account type", () => {
  const filename = resolve("lib/share/messages.ts");
  const source = readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loadedModule = { exports: {} };
  runInNewContext(compiled, { module: loadedModule, exports: loadedModule.exports }, { filename });
  assert.equal(
    loadedModule.exports.profileShareMessage("vendor"),
    "Follow me on Kova Market! Explore my products, find something you love, and buy directly from me.",
  );
  assert.equal(
    loadedModule.exports.profileShareMessage("agent"),
    "Follow me on Kova Market! Explore my available properties and find your next home or investment.",
  );
});

test("analytics exports only the web beacon allow-list", () => {
  const analytics = loadAnalyticsModule();
  assert.deepEqual(Array.from(analytics.WEB_EVENT_NAMES), [
    "storefront_view", "product_view", "app_handoff_click", "share_click", "search_submit",
  ]);
});

test("analytics sends one text/plain beacon event with web source and platform", async () => {
  const calls = [];
  const analytics = loadAnalyticsModule({
    navigator: {
      sendBeacon(url, body) {
        calls.push({ url, body });
        return true;
      },
    },
    fetch: () => { throw new Error("fetch must not run when sendBeacon succeeds"); },
  });
  analytics.trackWebEvent({
    name: "storefront_view",
    merchantId,
    metadata: { surface: "showroom" },
  });
  await flushMicrotasks();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://staging.example/api/v1/public/analytics/events");
  assert.match(calls[0].body.type, /^text\/plain/);
  const payload = JSON.parse(await calls[0].body.text());
  assert.deepEqual(Object.keys(payload), ["events"]);
  assert.equal(payload.events.length, 1);
  const [event] = payload.events;
  assert.deepEqual(Object.keys(event).sort(), ["clientEventId", "merchantId", "metadata", "name", "platform", "source"].sort());
  assert.match(event.clientEventId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(event.name, "storefront_view");
  assert.equal(event.source, "web");
  assert.equal(event.platform, "web");
  assert.equal(event.merchantId, merchantId);
  assert.deepEqual(event.metadata, { surface: "showroom" });

  const defaultBase = loadAnalyticsModule({
    processEnv: {},
    navigator: { sendBeacon: (url) => { calls.push({ url, body: null }); return true; } },
  });
  defaultBase.trackWebEvent({ name: "product_view", merchantId, postId });
  await flushMicrotasks();
  assert.equal(calls.at(-1).url, "https://api.kovadml.com/api/v1/public/analytics/events");
});

test("analytics ignores unknown names and invalid IDs", async () => {
  const calls = [];
  const analytics = loadAnalyticsModule({
    navigator: {
      sendBeacon(url, body) {
        calls.push(body);
        return true;
      },
    },
  });
  analytics.trackWebEvent({ name: "listing_view", merchantId });
  analytics.trackWebEvent({ name: "order_created", merchantId });
  analytics.trackWebEvent({ name: "payment_completed", merchantId });
  await flushMicrotasks();
  assert.equal(calls.length, 0);

  analytics.trackWebEvent({
    name: "share_click",
    merchantId: "../bad",
    postId: "x".repeat(65),
    metadata: { channel: "native", surface: "post_detail" },
  });
  await flushMicrotasks();
  assert.equal(calls.length, 1);
  const payload = JSON.parse(await calls[0].text());
  assert.equal("merchantId" in payload.events[0], false);
  assert.equal("postId" in payload.events[0], false);
  assert.equal(payload.events[0].name, "share_click");

  analytics.trackWebEvent({
    name: "search_submit",
    merchantId: "a".repeat(64),
    metadata: { scope: "storefront" },
  });
  await flushMicrotasks();
  const second = JSON.parse(await calls[1].text()).events[0];
  assert.equal(second.merchantId, "a".repeat(64));
  assert.equal(second.name, "search_submit");
});

test("analytics runs for every allowed web event name", async () => {
  const calls = [];
  const analytics = loadAnalyticsModule({
    navigator: { sendBeacon: (url, body) => { calls.push(body); return true; } },
  });
  for (const name of analytics.WEB_EVENT_NAMES) analytics.trackWebEvent({ name, merchantId });
  await flushMicrotasks();
  assert.equal(calls.length, 1);
  const events = JSON.parse(await calls[0].text()).events;
  assert.deepEqual(events.map((event) => event.name), Array.from(analytics.WEB_EVENT_NAMES));
  assert.ok(events.every((event) => event.source === "web" && event.platform === "web"));
  assert.equal(new Set(events.map((event) => event.clientEventId)).size, events.length);
});

test("analytics metadata strips blocked keys, invalid values, and enforces size bounds", async () => {
  const analytics = loadAnalyticsModule();
  assert.equal(analytics.sanitizeAnalyticsMetadata({
    query: "secret", Q: "secret", search: "secret", email: "a@b.c", phone: "123",
    phonenumber: "123", password: "pw", token: "jwt", name: "Jane", content: "x", message: "hello",
    "bad key": "x", ["k".repeat(41)]: "long-key",
  }), undefined);
  const clean = JSON.parse(JSON.stringify(analytics.sanitizeAnalyticsMetadata({
    surface: "  showroom  ",
    channel: "c".repeat(250),
    count: 5,
    flag: false,
    badNumber: Number.NaN,
    nested: { a: 1 },
    list: ["x"],
  })));
  assert.deepEqual(clean, { surface: "showroom", channel: "c".repeat(200), count: 5, flag: false });

  const cappedKeys = Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`key${index}`, "x".repeat(180)]));
  const bounded = JSON.parse(JSON.stringify(analytics.sanitizeAnalyticsMetadata(cappedKeys)));
  assert.ok(Object.keys(bounded).length > 0 && Object.keys(bounded).length <= 10);
  assert.ok(JSON.stringify(bounded).length <= 1024);

  const calls = [];
  const sender = loadAnalyticsModule({
    navigator: { sendBeacon: (url, body) => { calls.push(body); return true; } },
  });
  sender.trackWebEvent({
    name: "search_submit",
    merchantId,
    metadata: { scope: "storefront", query: "raw search text", q: "raw", email: "a@b.c" },
  });
  await flushMicrotasks();
  const payloadText = await calls[0].text();
  assert.equal(payloadText.includes("raw search text"), false);
  const event = JSON.parse(payloadText).events[0];
  assert.deepEqual(event.metadata, { scope: "storefront" });
});

test("analytics batches at most 20 events per beacon and coalesces in a microtask", async () => {
  const batches = [];
  const analytics = loadAnalyticsModule({
    navigator: {
      sendBeacon(url, body) {
        batches.push(body);
        return true;
      },
    },
  });
  for (let index = 0; index < 25; index += 1) {
    analytics.trackWebEvent({ name: "share_click", metadata: { index } });
  }
  assert.equal(batches.length, 1);
  assert.equal(JSON.parse(await batches[0].text()).events.length, 20);
  await flushMicrotasks();
  assert.equal(batches.length, 2);
  const second = JSON.parse(await batches[1].text()).events;
  assert.equal(second.length, 5);
  assert.deepEqual(second.map((event) => event.metadata.index), [20, 21, 22, 23, 24]);

  const coalesced = [];
  const secondSender = loadAnalyticsModule({
    navigator: {
      sendBeacon(url, body) {
        coalesced.push(body);
        return true;
      },
    },
  });
  secondSender.trackWebEvent({ name: "storefront_view", merchantId });
  secondSender.trackWebEvent({ name: "product_view", merchantId, postId });
  assert.equal(coalesced.length, 0);
  await flushMicrotasks();
  assert.equal(coalesced.length, 1);
  assert.equal(JSON.parse(await coalesced[0].text()).events.length, 2);
});

test("analytics falls back to keepalive fetch without credentials and never retries", async () => {
  for (const sendBeacon of [() => false, () => { throw new Error("blocked"); }]) {
    const calls = [];
    const analytics = loadAnalyticsModule({
      navigator: { sendBeacon },
      fetch(url, options) {
        calls.push({ url, options });
        return Promise.resolve(new Response("", { status: 500 }));
      },
    });
    analytics.trackWebEvent({
      name: "app_handoff_click",
      merchantId,
      postId,
      metadata: { surface: "post_detail", target: "android_intent" },
    });
    await flushMicrotasks();
    assert.equal(calls.length, 1);
    const { url, options } = calls[0];
    assert.equal(url, "https://staging.example/api/v1/public/analytics/events");
    assert.equal(options.method, "POST");
    assert.match(options.headers["Content-Type"], /^text\/plain/);
    assert.equal(options.credentials, "omit");
    assert.equal(options.keepalive, true);
    assert.equal(options.retry, undefined);
    const payload = JSON.parse(options.body);
    assert.equal(payload.events[0].name, "app_handoff_click");
  }

  let rejectingCalls = 0;
  const rejecting = loadAnalyticsModule({
    navigator: { sendBeacon: () => false },
    fetch: () => {
      rejectingCalls += 1;
      return Promise.reject(new Error("offline"));
    },
  });
  rejecting.trackWebEvent({ name: "search_submit", merchantId, metadata: { scope: "storefront" } });
  await flushMicrotasks();
  assert.equal(rejectingCalls, 1);
});

test("analytics is a server-side no-op", async () => {
  const calls = [];
  const analytics = loadAnalyticsModule({
    window: undefined,
    navigator: undefined,
    fetch: () => { calls.push("fetch"); return Promise.resolve(new Response("")); },
  });
  analytics.trackWebEvent({ name: "storefront_view", merchantId });
  await flushMicrotasks();
  assert.equal(calls.length, 0);
});

test("view beacons mount only on resolved legacy www share pages", () => {
  const read = (path) => readFileSync(resolve(path), "utf8");
  const subdomain = read("app/merchant-site/[username]/[[...path]]/page.tsx");
  assert.equal(subdomain.includes("ViewBeacon"), false);
  assert.equal(subdomain.includes("resolveShare"), false);
  assert.ok(subdomain.includes("getStorefront"));
  assert.ok(subdomain.includes("getStorefrontListing"));

  const shareDetail = read("components/ShareDetail.tsx");
  assert.equal(shareDetail.includes("ViewBeacon"), false);
  assert.ok(shareDetail.includes("/brand/verified-blue.svg"));
  assert.equal(shareDetail.includes("verifiedType"), false);

  const detail = read("app/share/[kind]/[id]/page.tsx");
  assert.ok(detail.includes("<ViewBeacon"));
  assert.ok(detail.includes('name="product_view"'));
  assert.ok(detail.includes('name="storefront_view"'));
  const search = read("app/share/[kind]/[id]/search/page.tsx");
  assert.ok(search.includes("<ViewBeacon"));
  assert.ok(search.includes('name="storefront_view"'));
  const category = read("app/share/[kind]/[id]/category/[category]/page.tsx");
  assert.ok(category.includes("<ViewBeacon"));
  assert.ok(category.includes('name="storefront_view"'));

  const showroom = read("components/showroom/MerchantShowroom.tsx");
  assert.ok(showroom.includes("/brand/verified-blue.svg"));
  assert.equal(showroom.includes("verifiedType"), false);

  const listings = read("components/showroom/MerchantListings.tsx");
  assert.ok(listings.includes("getMerchantListings"));
  assert.ok(listings.includes("getStorefrontCategoryListings"));
  assert.ok(listings.includes("getMerchantPosts"));
  assert.ok(listings.includes("merchantSubdomainUsername"));
});
