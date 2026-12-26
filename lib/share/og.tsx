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
    96,
  );
  const products = (extras?.listingImages ?? []).slice(0, 2);
  const avatarInitial = (share.username?.[0] ?? "K").toUpperCase();

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: "56px 48px 48px",
        background: "#ffffff",
        fontFamily: "sans-serif",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Top-right subtle Kova badge */}
      <div
        style={{
          position: "absolute",
          top: 40,
          right: 40,
          display: "flex",
          alignItems: "center",
          padding: "10px 20px",
          borderRadius: 999,
          background: "#f2f3f5",
          border: "1px solid rgba(18, 18, 31, 0.08)",
          color: ink,
          fontSize: 24,
          fontWeight: 700,
          letterSpacing: -0.4,
        }}
      >
        Kova
      </div>

      {/* Centered vertical profile header (matches mobile app) */}
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          paddingTop: 28,
        }}
      >
        <div
          style={{
            width: 210,
            height: 210,
            borderRadius: 999,
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: brandSoft,
            border: "3px solid rgba(18, 18, 31, 0.08)",
            boxShadow: "0 18px 42px -18px rgba(18, 18, 31, 0.2)",
          }}
        >
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt=""
              width={210}
              height={210}
              style={{
                width: 210,
                height: 210,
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
                fontSize: 84,
                fontWeight: 700,
              }}
            >
              {avatarInitial}
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            marginTop: 28,
            fontSize: usernameLabel.length > 20 ? 52 : 62,
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: -1.4,
            color: ink,
          }}
        >
          {truncate(usernameLabel, 30)}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginTop: 14,
            padding: "8px 22px",
            borderRadius: 999,
            background: "#f1f2f4",
            color: inkSoft,
            fontSize: 26,
            fontWeight: 700,
          }}
        >
          {truncate(categoryLabel, 32)}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            maxWidth: 860,
            marginTop: 18,
            fontSize: 28,
            fontWeight: 400,
            lineHeight: 1.35,
            color: muted,
            textAlign: "center",
          }}
        >
          {offerSummary}
        </div>
      </div>

      {/* Soft centered divider */}
      <div
        style={{
          display: "flex",
          width: "100%",
          height: 2,
          background: "linear-gradient(90deg, transparent 0%, rgba(18, 18, 31, 0.12) 18%, rgba(18, 18, 31, 0.12) 82%, transparent 100%)",
          marginTop: 42,
          marginBottom: 40,
        }}
      />

      {/* First two published listings filling the lower vertical frame */}
      {products.length > 0 ? (
        <div
          style={{
            flex: 1,
            display: "flex",
            width: "100%",
            gap: 24,
            minHeight: 0,
          }}
        >
          {products.map((src, index) => (
            <div
              key={`preview-${index}`}
              style={{
                flex: 1,
                display: "flex",
                height: "100%",
                borderRadius: 30,
                overflow: "hidden",
                background: "#f4f5f7",
                border: "1px solid rgba(18, 18, 31, 0.08)",
              }}
            >
              <img
                src={src}
                alt=""
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: 30,
                  objectFit: "cover",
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
            borderRadius: 30,
            background: "#f4f5f7",
            border: "1px solid rgba(18, 18, 31, 0.08)",
            color: muted,
            fontSize: 32,
            fontWeight: 600,
          }}
        >
          Visit showroom on Kova
        </div>
      )}
    </div>
  );
}

/**
 * The vertical 1080x1350 card used for shared links.
 * Merchants render as a privacy-safe centered vertical profile card (username
 * only, never full name) with their avatar, category, short summary and up to
 * two published listing images filling the lower frame. Posts show only the
 * clean product/listing image filling the entire vertical frame.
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
        background: "#ffffff",
        overflow: "hidden",
      }}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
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
