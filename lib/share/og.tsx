import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactElement } from "react";

import type { ResolvedShare } from "@/lib/share/data";

const ink = "#12121f";
const inkSoft = "#3d3a4d";
const muted = "#6e6981";
const forest = "#0c4317";
const brandSoft = "#e8ffe8";

function truncate(value: string, max: number): string {
  const collapsed = value.replace(/\s+/g, " ").trim();
  return collapsed.length > max
    ? `${collapsed.slice(0, max - 1).trimEnd()}…`
    : collapsed;
}

export type MerchantOgExtras = {
  avatarDataUrl?: string | null;
  listingImages?: string[];
  offerSummary?: string | null;
};

function merchantOgElement(
  share: Extract<ResolvedShare, { entity: "merchant" }>,
  extras?: MerchantOgExtras,
): ReactElement {
  // STRICT PRIVACY: Never render share.title (which may carry a registered full name).
  const usernameLabel = share.handle ?? (
    share.eyebrow === "Agent"
      ? "Kova Agent"
      : share.eyebrow === "Seller"
        ? "Kova Seller"
        : "Kova Showroom"
  );
  const avatarSrc = extras?.avatarDataUrl ?? share.image?.url ?? null;
  const categoryLabel = share.category || share.eyebrow;
  const offerSummary = truncate(
    extras?.offerSummary || share.offerSummary || "Browse published listings on Kova.",
    110,
  );
  const products = (extras?.listingImages ?? []).slice(0, 2);
  const avatarInitial = (share.username?.[0] ?? "K").toUpperCase();

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        padding: 24,
        background: "#eff1f3",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: "34px 38px 32px",
          borderRadius: 34,
          background: "#ffffff",
          border: "1px solid rgba(18, 18, 31, 0.08)",
          boxShadow: "0 18px 46px -28px rgba(18, 18, 31, 0.25)",
          overflow: "hidden",
        }}
      >
        {/* Top miniature profile row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            width: "100%",
            gap: 24,
          }}
        >
          <div
            style={{
              width: 112,
              height: 112,
              borderRadius: 999,
              overflow: "hidden",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: brandSoft,
              border: "2px solid rgba(18, 18, 31, 0.08)",
              flexShrink: 0,
            }}
          >
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt=""
                width={112}
                height={112}
                style={{
                  width: 112,
                  height: 112,
                  borderRadius: 999,
                  objectFit: "cover",
                }}
              />
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: forest,
                  fontSize: 48,
                  fontWeight: 700,
                }}
              >
                {avatarInitial}
              </div>
            )}
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              minWidth: 0,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: usernameLabel.length > 20 ? 36 : 44,
                  fontWeight: 700,
                  lineHeight: 1.08,
                  letterSpacing: -1.1,
                  color: ink,
                }}
              >
                {truncate(usernameLabel, 32)}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                marginTop: 8,
                gap: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "5px 14px",
                  borderRadius: 999,
                  background: "#f1f2f4",
                  color: inkSoft,
                  fontSize: 18,
                  fontWeight: 700,
                }}
              >
                {truncate(categoryLabel, 32)}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                marginTop: 10,
                fontSize: 21,
                fontWeight: 400,
                lineHeight: 1.3,
                color: muted,
              }}
            >
              {offerSummary}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "9px 18px",
              borderRadius: 999,
              background: "#f4f5f7",
              border: "1px solid rgba(18, 18, 31, 0.06)",
              color: ink,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: -0.3,
              alignSelf: "flex-start",
              flexShrink: 0,
            }}
          >
            Kova
          </div>
        </div>

        {/* Soft divider */}
        <div
          style={{
            display: "flex",
            width: "100%",
            height: 1,
            background: "linear-gradient(90deg, transparent 0%, rgba(18, 18, 31, 0.12) 15%, rgba(18, 18, 31, 0.12) 85%, transparent 100%)",
            marginTop: 26,
            marginBottom: 24,
          }}
        />

        {/* First two published product/post images */}
        {products.length > 0 ? (
          <div
            style={{
              flex: 1,
              display: "flex",
              width: "100%",
              gap: 20,
              minHeight: 0,
            }}
          >
            {products.map((src, index) => (
              <div
                key={`preview-${index}`}
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: "100%",
                  borderRadius: 24,
                  overflow: "hidden",
                  background: "#ffffff",
                  border: "1px solid rgba(18, 18, 31, 0.09)",
                  padding: 12,
                }}
              >
                <img
                  src={src}
                  alt=""
                  style={{
                    maxWidth: "100%",
                    maxHeight: "100%",
                    borderRadius: 16,
                    objectFit: "contain",
                  }}
                />
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 24,
              background: "#f4f5f7",
              border: "1px solid rgba(18, 18, 31, 0.06)",
              color: muted,
              fontSize: 24,
              fontWeight: 600,
            }}
          >
            Visit showroom on Kova
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The 1200x630 card used for shared links.
 * Merchants render as a privacy-safe miniature profile card (username only,
 * never full name) with their avatar, category, short summary and up to two
 * published listing images. Posts show only the clean product/listing image.
 */
export function shareOgElement(
  share: ResolvedShare,
  merchantExtras?: MerchantOgExtras,
): ReactElement {
  if (share.entity === "merchant") {
    return merchantOgElement(share, merchantExtras);
  }
  const imageUrl = share.image?.url;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#ffffff",
      }}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          style={{
            maxWidth: "100%",
            maxHeight: "100%",
            objectFit: "contain",
          }}
        />
      ) : null}
    </div>
  );
}

let fallbackBytes: Promise<Uint8Array<ArrayBuffer>> | null = null;

function readFallback(): Promise<Uint8Array<ArrayBuffer>> {
  fallbackBytes ??= readFile(join(process.cwd(), "public", "og.jpg")).then(
    (buffer) => {
      const copy = new Uint8Array(buffer.byteLength);
      copy.set(buffer);
      return copy;
    },
  );
  return fallbackBytes;
}

/**
 * Serve the static 1200x630 JPEG instead of redirecting, so crawlers always
 * receive a single successful image response even if OG rendering fails.
 */
export async function ogFallbackResponse(): Promise<Response> {
  try {
    const bytes = await readFallback();
    return new Response(new Blob([bytes], { type: "image/jpeg" }), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(bytes.byteLength),
        "Cache-Control":
          "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
      },
    });
  } catch {
    return new Response("Open Graph image unavailable", { status: 500 });
  }
}
