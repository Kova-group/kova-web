import { ImageResponse } from "next/og";
import sharp from "sharp";

import { getMerchantPreviewSnapshot, resolveShare, trustedMediaUrl } from "@/lib/share/data";
import { ogFallbackResponse, shareOgElement } from "@/lib/share/og";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE_CONTROL =
  "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400";
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

async function fetchNormalizedDataUrl(
  rawUrl: string | null | undefined,
  maxWidth: number,
  maxHeight: number,
  fit: "cover" | "inside",
): Promise<string | null> {
  const src = trustedMediaUrl(rawUrl);
  if (!src) return null;

  try {
    const upstream = await fetch(src, {
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      headers: { Accept: "image/*" },
      next: { revalidate: 300 },
    });
    if (!upstream.ok || !upstream.headers.get("content-type")?.startsWith("image/")) {
      return null;
    }
    if (Number(upstream.headers.get("content-length")) > MAX_IMAGE_BYTES || !upstream.body) {
      await upstream.body?.cancel();
      return null;
    }
    const reader = upstream.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_IMAGE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }

    const bytes = await sharp(Buffer.concat(chunks), { limitInputPixels: 40000000 })
      .rotate()
      .resize({
        width: maxWidth,
        height: maxHeight,
        fit,
        position: "attention",
        withoutEnlargement: fit === "inside",
      })
      .jpeg({ quality: 84, mozjpeg: true })
      .toBuffer();

    return `data:image/jpeg;base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

async function fetchProductOnlyJpeg(
  rawUrl: string | null | undefined,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const src = trustedMediaUrl(rawUrl);
  if (!src) return null;

  try {
    const upstream = await fetch(src, {
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      headers: { Accept: "image/*" },
      next: { revalidate: 300 },
    });
    if (!upstream.ok || !upstream.headers.get("content-type")?.startsWith("image/")) {
      return null;
    }
    if (Number(upstream.headers.get("content-length")) > MAX_IMAGE_BYTES || !upstream.body) {
      await upstream.body?.cancel();
      return null;
    }
    const reader = upstream.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_IMAGE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }

    const bytes = await sharp(Buffer.concat(chunks), { limitInputPixels: 40000000 })
      .rotate()
      .resize({
        width: 1200,
        height: 630,
        fit: "contain",
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();

    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return copy;
  } catch {
    return null;
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kind: string; id: string }> },
) {
  const { kind, id } = await params;
  const share = await resolveShare(kind, id);

  if (share.status !== "ok") {
    return ogFallbackResponse();
  }

  try {
    if (share.entity === "merchant") {
      const snapshot = await getMerchantPreviewSnapshot(
        share.id,
        share.username,
        share.category,
        share.eyebrow,
        share.description,
      );
      const isSingle = snapshot.listingImages.length === 1;
      const [avatarDataUrl, ...listingDataUrls] = await Promise.all([
        fetchNormalizedDataUrl(share.image?.url, 224, 224, "cover"),
        ...snapshot.listingImages.map((url) =>
          fetchNormalizedDataUrl(
            url,
            isSingle ? 1040 : 600,
            isSingle ? 420 : 420,
            "inside",
          ),
        ),
      ]);

      return new ImageResponse(
        shareOgElement(share, {
          avatarDataUrl,
          listingImages: listingDataUrls.filter((url): url is string => Boolean(url)),
          offerSummary: snapshot.offerSummary,
        }),
        {
          width: 1200,
          height: 630,
          headers: { "Cache-Control": CACHE_CONTROL },
        },
      );
    }

    if (!share.image) {
      return ogFallbackResponse();
    }

    const productBytes = await fetchProductOnlyJpeg(share.image.url);
    if (!productBytes) {
      return ogFallbackResponse();
    }

    return new Response(new Blob([productBytes], { type: "image/jpeg" }), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(productBytes.byteLength),
        "Cache-Control": CACHE_CONTROL,
      },
    });
  } catch {
    return ogFallbackResponse();
  }
}
