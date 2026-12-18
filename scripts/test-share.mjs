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

const merchantId = "019e85a3-632f-753b-9121-31c53afa9cb1";
const postId = "019eee7c-1a65-72cb-abd5-36643c38c2b8";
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
  assert.equal(subdomains.merchantUsernameFromHost("freddie.kovadml.com.:443"), "freddie");
  assert.equal(subdomains.merchantUsernameFromHost("freddie.localhost:3000", true), "freddie");
  assert.equal(subdomains.merchantUsernameFromHost("freddie.localhost:3000", false), null);
  for (const host of [null, "kovadml.com", "www.kovadml.com", "api.kovadml.com", "minio.kovadml.com", "admin.kovadml.com",
    "freddie.kovadml.com.evil.example", "a.freddie.kovadml.com", "freddie.vercel.app", "evil.example",
    "bad_name.kovadml.com", "-freddie.kovadml.com", "freddie-.kovadml.com", "xn--abc.kovadml.com",
    "https://freddie.kovadml.com", "evil@freddie.kovadml.com", "freddie.kovadml.com,evil.example"]) {
    assert.equal(subdomains.merchantUsernameFromHost(host), null, host);
  }
  assert.equal(subdomains.merchantSubdomainUsername("a"), "a");
  assert.equal(subdomains.merchantSubdomainUsername("a".repeat(63)), "a".repeat(63));
  for (const username of ["a".repeat(64), "freddie_store", "freddie.store", "freddie store", "@freddie", ""]) {
    assert.equal(subdomains.merchantSubdomainUsername(username), null);
  }
});

test("host rewrites preserve clean showroom, search, category and detail paths without catching assets", () => {
  const { subdomains } = loadShareModules();
  const host = "freddie.kovadml.com";
  for (const path of ["/", "/search/", "/category/Phones%20%26%20Accessories/", `/share/product/${postId}/`, `/share/property/${postId}/`]) {
    assert.equal(subdomains.merchantSubdomainRewrite(host, path), `/merchant-site/freddie${path}`);
    assert.equal(subdomains.merchantSubdomainRewrite("www.kovadml.com", path), null);
  }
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

test("username lookup uses public search but selects only the exact case-insensitive username", async () => {
  const requests = [];
  const { data } = loadShareModules(async (url, options) => {
    requests.push(url);
    assert.equal(options.cache, "no-store");
    assert.equal(options.headers.Authorization, undefined);
    return json({ data: [
      { id: "partial", username: "freddie-shop" },
      { id: "name-only", username: "other", firstname: "Freddie" },
      { id: merchantId, username: "Freddie" },
    ], hasNext: false });
  });
  const result = await data.findMerchantByUsername("FREDDIE");
  assert.equal(result.status, "ok");
  assert.equal(result.id, merchantId);
  assert.equal(requests.length, 1);
  assert.match(requests[0], /\/public\/merchants\?page=1&limit=50&q=freddie$/);
});

test("username lookup scans beyond the first page and refuses duplicate owners", async () => {
  for (const mode of ["later-match", "duplicate", "same-id"]) {
    const requests = [];
    const { data } = loadShareModules(async (url) => {
      requests.push(url);
      const page = Number(new URL(url).searchParams.get("page"));
      return json({ data: page === 1
        ? [{ id: merchantId, username: mode === "later-match" ? "freddie-shop" : "freddie" }]
        : [{ id: mode === "same-id" ? merchantId : "other-merchant", username: "Freddie" }, { id: "extra", username: null }],
      hasNext: page === 1 });
    });
    const result = await data.findMerchantByUsername("freddie");
    assert.equal(requests.length, 2);
    if (mode === "duplicate") assert.equal(result.reason, "ambiguous");
    else { assert.equal(result.status, "ok"); assert.equal(result.id, mode === "later-match" ? "other-merchant" : merchantId); }
  }
});

test("username lookup never fabricates an owner for missing, malformed, partial or exhausted search results", async () => {
  const missing = loadShareModules(async () => json({ data: [{ id: "partial", username: "freddie-shop" }], hasNext: false }));
  assert.equal((await missing.data.findMerchantByUsername("freddie")).reason, "not_found");
  const invalid = loadShareModules();
  for (const name of ["www", "api", "../bad", "freddie_store", ""]) {
    assert.equal((await invalid.data.findMerchantByUsername(name)).reason, "invalid");
  }
  for (const payload of [{}, { data: "bad", hasNext: false }, { data: [], hasNext: true }, { data: [], hasNext: "false" },
    { data: [{ id: "../bad", username: "freddie" }], hasNext: false }, { data: [{ id: merchantId, username: 42 }], hasNext: false }]) {
    const { data } = loadShareModules(async () => json(payload));
    assert.equal((await data.findMerchantByUsername("freddie")).reason, "error");
  }
  for (const mode of ["failure", "repeated", "limit"]) {
    const { data } = loadShareModules(async (url) => {
      const page = Number(new URL(url).searchParams.get("page"));
      if (mode === "failure" && page > 1) return json({}, 503);
      return json({ data: [{ id: mode === "repeated" ? merchantId : `merchant-${page}`, username: "freddie" }], hasNext: true });
    });
    const result = await data.findMerchantByUsername("freddie");
    assert.equal(result.status, "unavailable");
    assert.equal(result.reason, mode === "limit" ? "ambiguous" : "error");
  }
  const bounded = loadShareModules(async (url) => json({ data: [{ id: `merchant-${new URL(url).searchParams.get("page")}`, username: "freddie-shop" }], hasNext: true }));
  assert.equal((await bounded.data.findMerchantByUsername("freddie")).reason, "error");
});

test("username search retries transient public reads once without caching renames", async () => {
  let calls = 0;
  let username = "freddie";
  const { data } = loadShareModules(async () => ++calls === 1 ? json({}, 503) : json({ data: [{ id: merchantId, username }], hasNext: false }));
  assert.equal((await data.findMerchantByUsername("freddie")).status, "ok");
  assert.equal(calls, 2);
  username = "new-name";
  assert.equal((await data.findMerchantByUsername("freddie")).reason, "not_found");
  assert.equal(calls, 3);
});

test("kobo formatting retains fractional amounts", () => {
  const { data } = loadShareModules();
  assert.equal(data.formatKobo(30000000), "₦300,000");
  assert.equal(data.formatKobo(12345), "₦123.45");
});

test("cards use one paginated search request, safe media, and actual quantities", async () => {
  const requests = [];
  const { data } = loadShareModules(async (url) => {
    requests.push(url);
    return json({ data: [product], hasNext: true });
  });
  const result = await data.getMerchantPosts(merchantId, 2, " Phone ");
  assert.equal(result.status, "ok");
  assert.equal(requests.length, 1);
  assert.match(requests[0], /page=2&limit=20&q=Phone$/);
  assert.equal(result.posts[0].price, "₦300,000");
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

test("category pages reach matches after the first upstream page and retain search scope", async () => {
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

test("category pagination counts matching posts, not mixed upstream pages", async () => {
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

test("category scans fail honestly on partial failures, repeated pages, or work limits", async () => {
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

test("merchant reads retry a transient failure once, but never invalid IDs", async () => {
  let calls = 0;
  const { data } = loadShareModules(async () => ++calls === 1 ? json({}, 503) : json({ data: [], hasNext: false }));
  assert.equal((await data.getMerchantPosts(merchantId)).status, "ok");
  assert.equal(calls, 2);
  const invalid = loadShareModules(async () => { throw new Error("Must not fetch"); });
  assert.equal((await invalid.data.getMerchantPosts("../../bad")).status, "error");
});

test("post detail failures are not retried or counted twice", async () => {
  let calls = 0;
  const { data } = loadShareModules(async () => { calls += 1; return json({}, 503); });
  const result = await data.resolveShare("product", postId);
  assert.equal(result.status, "unavailable");
  assert.equal(calls, 1);
});

test("plan badges match mobile and merchant metadata does not load listings", async () => {
  for (const [planName, expected] of [["GOLD", "gold"], ["ELITE ANNUALLY", "gold"], ["STANDARD", "blue"], ["BASIC", null]]) {
    const requests = [];
    const { data } = loadShareModules(async (url) => {
      requests.push(url);
      return json({ username: "merchant", firstname: "Merchant", planName, postCount: 0 });
    });
    const result = await data.resolveShare("seller", merchantId);
    assert.equal(result.status, "ok");
    assert.equal(result.verifiedType, expected);
    // Merchant detail + public reviews (best-effort); never the listings feed.
    assert.equal(requests.length, 2);
    assert.ok(requests.some((url) => url.includes("/review")));
    assert.ok(requests.every((url) => !url.includes("/posts")));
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
});

test("post share carries rating summary and public reviews", async () => {
  const { data } = loadShareModules(async (url) => {
    if (String(url).includes("/review")) {
      return json({
        reviews: [
          { id: "r1", rating: 5, comment: "Exactly as pictured.", updatedAt: "2026-12-12T10:00:00Z", reviewer: { id: "u1", firstname: "Funke", lastname: "Adeyemi", username: "funke", profilePicture: image } },
          { id: "r2", rating: 4, comment: null, updatedAt: "2026-12-10T10:00:00Z", reviewer: { id: "u2", firstname: null, lastname: null, username: "chidi_fan", profilePicture: null } },
        ],
        page: 1, total: 12,
      });
    }
    return json({ ...product, ratingAvg: 4.8, ratingCount: 12 });
  });
  const result = await data.resolveShare("product", postId);
  assert.equal(result.status, "ok");
  assert.equal(result.ratingAvg, 4.8);
  assert.equal(result.ratingCount, 12);
  assert.equal(result.reviews.status, "ok");
  assert.equal(result.reviews.count, 12);
  assert.equal(result.reviews.average, 4.8);
  assert.equal(result.reviews.reviews.length, 2);
  assert.equal(result.reviews.reviews[0].reviewerName, "Funke Adeyemi");
  assert.equal(result.reviews.reviews[0].avatarUrl, image);
  assert.equal(result.reviews.reviews[1].reviewerName, "chidi_fan");
  assert.equal(result.reviews.reviews[1].avatarUrl, null);
});

test("review fetch failure keeps the post share but marks reviews as error", async () => {
  const { data } = loadShareModules(async (url) => {
    if (String(url).includes("/review")) return json({}, 503);
    return json({ ...product, ratingAvg: 4.8, ratingCount: 12 });
  });
  const result = await data.resolveShare("product", postId);
  assert.equal(result.status, "ok");
  assert.equal(result.ratingAvg, 4.8);
  assert.equal(result.reviews.status, "error");
});

test("empty review pages stay an honest empty state, not an error", async () => {
  const { data } = loadShareModules(async (url) => {
    if (String(url).includes("/review")) return json({ reviews: [], page: 1, total: 0 });
    return json(product);
  });
  const result = await data.resolveShare("product", postId);
  assert.equal(result.status, "ok");
  assert.equal(result.ratingAvg, null);
  assert.equal(result.reviews.status, "ok");
  assert.equal(result.reviews.average, null);
  assert.equal(result.reviews.count, 0);
  assert.equal(result.reviews.reviews.length, 0);
});

test("merchant share carries rating count and public reviews", async () => {
  const { data } = loadShareModules(async (url) => {
    const u = String(url);
    if (u.includes("/review")) {
      return json({
        reviews: [{ reviewerId: "u1", reviewer: "Funke Adeyemi", reviewerPfp: null, rating: 5, comment: "Great seller", modifiedLast: "2026-12-12T10:00:00Z" }],
        merchant: { id: merchantId, name: "Merchant Seller", profilePicture: null, rating: 4.8, ratingCount: 12 },
        page: 1, count: 1, total: 1,
      });
    }
    return json({ username: "merchant", firstname: "Merchant", lastname: "Seller", planName: "GOLD", postCount: 3, dealsCount: 2, followersCount: 5, followingCount: 1, rating: 4.8, ratingCount: 12, category: "Phones" });
  });
  const result = await data.resolveShare("seller", merchantId);
  assert.equal(result.status, "ok");
  assert.equal(result.ratingAvg, 4.8);
  assert.equal(result.ratingCount, 12);
  assert.equal(result.facts.find((fact) => fact.label === "Rating").value, "4.8 (12 reviews)");
  assert.equal(result.reviews.status, "ok");
  assert.equal(result.reviews.count, 1);
  assert.equal(result.reviews.average, 4.8);
  assert.equal(result.reviews.reviews[0].reviewerName, "Funke Adeyemi");
  assert.equal(result.reviews.reviews[0].comment, "Great seller");
});
