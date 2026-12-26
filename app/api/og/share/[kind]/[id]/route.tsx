import { resolveShare, trustedMediaUrl } from "@/lib/share/data";
import { ogFallbackResponse } from "@/lib/share/og";
import sharp from "sharp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE_CONTROL =
  "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400";
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

async function fetchImageBuffer(rawUrl: string | null | undefined): Promise<Buffer | null> {
  const src = trustedMediaUrl(rawUrl);
  if (!src) return null;

  try {
    const upstream = await fetch(src, {
      redirect: "error",
      signal: AbortSignal.timeout(8000),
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
    return Buffer.concat(chunks);
  } catch {
    return null;
  }
}

function jpegResponse(bytes: Buffer): Response {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Response(new Blob([copy], { type: "image/jpeg" }), {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(copy.byteLength),
      "Cache-Control": CACHE_CONTROL,
    },
  });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kind: string; id: string }> },
) {
  const { kind, id } = await params;
  const share = await resolveShare(kind, id);

  if (share.status !== "ok" || !share.image) {
    return ogFallbackResponse();
  }

  try {
    const input = await fetchImageBuffer(share.image.url);
    if (!input) {
      return ogFallbackResponse();
    }

    if (share.entity === "merchant") {
      // Profile link preview: ONLY the user's profile picture, preserving its
      // original orientation and aspect ratio with no text or distortion.
      const avatarBytes = await sharp(input, { limitInputPixels: 40000000 })
        .rotate()
        .resize({
          width: 1200,
          height: 1200,
          fit: "inside",
          withoutEnlargement: true,
        })
        .jpeg({ quality: 90, mozjpeg: true })
        .toBuffer();

      return jpegResponse(avatarBytes);
    }

    // Product & property link preview: clean vertical 1080x1350 image filling the frame.
    const listingBytes = await sharp(input, { limitInputPixels: 40000000 })
      .rotate()
      .resize({
        width: 1080,
        height: 1350,
        fit: "cover",
        position: "centre",
      })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();

    return jpegResponse(listingBytes);
  } catch {
    return ogFallbackResponse();
  }
}
