import { describe, expect, it } from "vitest";
import {
  buildAndroidIntentUrl,
  buildAppStoreDeferredUrl,
  buildNativeDeepLink,
  buildPlayStoreDeferredUrl,
  buildProductPath,
  KOVA_IOS_APP_STORE_URL,
} from "../src/lib/deepLink";

describe("deepLink (product handoff)", () => {
  it("product paths use /product/*", () => {
    expect(buildProductPath("abc")).toBe("/product/abc");
  });

  it("native scheme link carries merchant context", () => {
    expect(buildNativeDeepLink("abc", "amara")).toBe("kova://product/abc?source=showroom&vendor=amara");
  });

  it("android intent carries package + encoded Play fallback", () => {
    const url = buildAndroidIntentUrl("abc", "amara", "https://amara.kovadml.com");
    expect(url).toContain("intent://product/abc?");
    expect(url).toContain("package=com.kovamarketplace.app");
    expect(url).toContain("S.browser_fallback_url=");
  });

  it("play deferred referrer preserves productId + vendor", () => {
    const url = new URL(buildPlayStoreDeferredUrl("abc", "amara"));
    const referrer = new URLSearchParams(url.searchParams.get("referrer") ?? "");
    expect(referrer.get("productId")).toBe("abc");
    expect(referrer.get("vendor")).toBe("amara");
  });

  it("never invents an iOS App Store URL", () => {
    // Reference frontend default was a placeholder id; must be empty unless env-set.
    expect(KOVA_IOS_APP_STORE_URL).toBe("");
    expect(buildAppStoreDeferredUrl("abc", "amara")).toBe("");
  });
});
