import type { Metadata } from "next";

import type { ShareResolution } from "@/lib/share/data";
import { site } from "@/lib/site";

const FALLBACK_IMAGE = {
  url: `${site.shareOrigin}/og.jpg`,
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: "Kova — everything you need around campus, in one place.",
} as const;

function generatedImageUrl(kind: string, id: string): string {
  return `${site.shareOrigin}/api/og/share/${kind}/${encodeURIComponent(id)}/`;
}

const unavailableDescriptions = {
  invalid: "This link is not a valid Kova share link.",
  not_found: "This listing or profile is no longer available on Kova.",
  error: "Kova could not load this link right now. Please try again.",
} as const;

/**
 * Builds metadata for one resolved share link.
 *
 * Exactly one image is emitted. A content image is only referenced after the
 * server has verified that its upstream host is trusted and that it really is
 * an image. Every other case uses the static 1200x630 `public/og.jpg`.
 */
export function buildShareMetadata(resolution: ShareResolution): Metadata {
  if (resolution.status === "unavailable") {
    const title = "Kova link unavailable · Kova";
    const description = unavailableDescriptions[resolution.reason];

    return {
      title: { absolute: title },
      description,
      alternates: { canonical: resolution.canonicalUrl },
      robots: { index: false, follow: true },
      openGraph: {
        type: "website",
        locale: "en_NG",
        url: resolution.canonicalUrl,
        siteName: "Kova",
        title,
        description,
        images: [{ ...FALLBACK_IMAGE }],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [FALLBACK_IMAGE.url],
      },
    };
  }

  const isProperty =
    resolution.entity === "post" && resolution.postType === "PROPERTY";
  // Property link previews intentionally omit platform branding and agent names.
  const title = isProperty
    ? resolution.metaTitle
    : `${resolution.metaTitle} · Kova`;
  const isMerchant = resolution.entity === "merchant";
  const image = resolution.image
    ? isMerchant
      ? {
          url: generatedImageUrl(resolution.kind, resolution.id),
          type: "image/jpeg",
          alt: resolution.image.alt,
          ...(resolution.image.width && resolution.image.height
            ? { width: resolution.image.width, height: resolution.image.height }
            : {}),
        }
      : {
          url: generatedImageUrl(resolution.kind, resolution.id),
          width: 1080,
          height: 1350,
          type: "image/jpeg",
          alt: resolution.image.alt,
        }
    : { ...FALLBACK_IMAGE };

  return {
    title: { absolute: title },
    description: resolution.metaDescription || undefined,
    alternates: { canonical: resolution.canonicalUrl },
    robots: { index: false, follow: true },
    openGraph: {
      type: "website",
      locale: "en_NG",
      url: resolution.canonicalUrl,
      ...(isProperty ? {} : { siteName: "Kova" }),
      title,
      description: resolution.metaDescription || undefined,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: resolution.metaDescription || undefined,
      images: [image.url],
    },
  };
}
