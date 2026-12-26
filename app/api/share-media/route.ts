import sharp from "sharp";

import { trustedMediaUrl } from "@/lib/share/data";

export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024 * 1024;

/** Same-origin image bytes for canvas exports. Never proxy video or arbitrary hosts. */
export async function GET(request: Request) {
  const src = trustedMediaUrl(new URL(request.url).searchParams.get("src"));
  if (!src || !new URL(src).pathname.startsWith("/media/images/")) {
    return Response.json({ error: "Unsupported listing image." }, { status: 400 });
  }

  try {
    const upstream = await fetch(src, {
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: { Accept: "image/*" },
      next: { revalidate: 3600 },
    });
    if (!upstream.ok || !upstream.headers.get("content-type")?.startsWith("image/")) {
      return Response.json({ error: "Listing image unavailable." }, { status: 502 });
    }
    if (Number(upstream.headers.get("content-length")) > MAX_BYTES || !upstream.body) {
      await upstream.body?.cancel();
      return Response.json({ error: "Listing image is too large." }, { status: 413 });
    }

    const reader = upstream.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return Response.json({ error: "Listing image is too large." }, { status: 413 });
      }
      chunks.push(value);
    }

    const bytes = await sharp(Buffer.concat(chunks), { limitInputPixels: 40000000 })
      .rotate()
      .resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true })
      .png({ compressionLevel: 6 })
      .toBuffer();
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json({ error: "Could not prepare this listing image." }, { status: 502 });
  }
}
