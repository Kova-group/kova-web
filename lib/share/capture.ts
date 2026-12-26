import type { ResolvedPostShare } from "@/lib/share/data";
import { extractVideoThumbnail } from "@/components/showroom/videoPreviewManager";

export const CAPTURE_MESSAGE = "I'm interested in this.";

export type CapturedListing = {
  blob: Blob;
  file: File;
  url: string;
  note: string | null;
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timeout = window.setTimeout(() => {
      image.src = "";
      reject(new Error("The listing photo took too long to load. Please try again."));
    }, 15000);
    image.onload = () => { window.clearTimeout(timeout); resolve(image); };
    image.onerror = () => {
      window.clearTimeout(timeout);
      reject(new Error("This photo couldn’t be captured. Try another photo or retry."));
    };
    image.src = src;
  });
}

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius = 18) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function ellipsis(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  let value = text.trimEnd();
  while (value && ctx.measureText(`${value}…`).width > width) value = value.slice(0, -1);
  return `${value}…`;
}

function lines(ctx: CanvasRenderingContext2D, text: string, width: number, limit: number): string[] {
  const result: string[] = [];
  let line = "";
  // Splitting oversized words as well keeps URLs and long titles inside the card.
  for (const word of text.replace(/\s+/g, " ").trim().split(" ")) {
    if (ctx.measureText(line ? `${line} ${word}` : word).width <= width) {
      line = line ? `${line} ${word}` : word;
      continue;
    }
    if (line) result.push(line);
    line = "";
    for (const character of word) {
      if (line && ctx.measureText(line + character).width > width) {
        result.push(line);
        line = "";
      }
      line += character;
    }
  }
  if (line) result.push(line);
  if (result.length > limit) {
    return [...result.slice(0, limit - 1), ellipsis(ctx, result[limit - 1], width)];
  }
  return result;
}

function write(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, width: number, lineHeight: number, limit: number) {
  const wrapped = lines(ctx, value, width, limit);
  for (const line of wrapped) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

async function captureMedia(post: ResolvedPostShare): Promise<{
  source: CanvasImageSource | null;
  width: number;
  height: number;
  note: string | null;
}> {
  const gallery = document.querySelector(`[data-capture-post="${CSS.escape(post.id)}"]`);
  const active = gallery?.querySelector<HTMLImageElement | HTMLVideoElement>("[data-capture-media]");
  const activeUrl = active?.currentSrc || active?.src;
  const belongsToPost = post.media.some((item) => item.url === activeUrl);
  let note: string | null = null;

  // 1. Live active video frame if already loaded and CORS-clean.
  if (active instanceof HTMLVideoElement && belongsToPost) {
    if (active.readyState >= 2 && active.videoWidth > 0) {
      try {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 1600 / Math.max(active.videoWidth, active.videoHeight));
        canvas.width = Math.round(active.videoWidth * scale);
        canvas.height = Math.round(active.videoHeight * scale);
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(active, 0, 0, canvas.width, canvas.height);
          ctx.getImageData(0, 0, 1, 1);
          return { source: canvas, width: canvas.width, height: canvas.height, note };
        }
      } catch {
        // Fall through to thumbnail extractor or genuine photo.
      }
    }
    const extracted = await extractVideoThumbnail(activeUrl || "");
    if (extracted.status === "ok") {
      try {
        const thumbImage = await loadImage(extracted.dataUrl);
        return { source: thumbImage, width: thumbImage.naturalWidth, height: thumbImage.naturalHeight, note };
      } catch {
        // Fall through to listing photo.
      }
    }
    note = "The current video frame wasn’t available, so the card uses the listing photo.";
  }

  // 2. Active photo or first listing photo.
  const photo = active instanceof HTMLImageElement && belongsToPost
    ? activeUrl
    : post.media.find((item) => item.type === "image")?.url;
  if (photo) {
    const image = await loadImage(`/api/share-media/?src=${encodeURIComponent(photo)}`);
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, note };
  }

  // 3. Video-only listing (e.g., user clicked Capture before video finished loading).
  const firstVideo = post.media.find((item) => item.type === "video");
  if (firstVideo) {
    const extracted = await extractVideoThumbnail(firstVideo.url);
    if (extracted.status === "ok") {
      try {
        const thumbImage = await loadImage(extracted.dataUrl);
        return { source: thumbImage, width: thumbImage.naturalWidth, height: thumbImage.naturalHeight, note: null };
      } catch {
        // Fall through to clean placeholder.
      }
    }
    return {
      source: null,
      width: 0,
      height: 0,
      note: "No video frame was available. The card includes the listing details without a photo.",
    };
  }

  return { source: null, width: 0, height: 0, note: null };
}

/**
 * Draw the complete vertical capture export.
 * Preview, Copy Image, Download Image, and native Share all use these exact PNG bytes.
 */
export async function captureListingCard(post: ResolvedPostShare): Promise<CapturedListing> {
  await document.fonts.load('700 32px "Nunito Sans Variable"');
  const [media, logo] = await Promise.all([
    captureMedia(post),
    loadImage("/brand/kova-logo-main.svg"),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 2400;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn’t create the card. Please try another browser.");

  const ink = "#1a1a2e";
  const muted = "#6e6981";
  const forest = "#0c4317";
  const isProperty = post.postType === "PROPERTY";
  const font = (weight: number, size: number) => `${weight} ${size}px "Nunito Sans Variable", "Nunito Sans", sans-serif`;

  const cardX = 26;
  const cardTop = 26;
  const cardWidth = 1028;
  const padX = 52;
  const x = cardX + padX;
  const contentWidth = cardWidth - padX * 2;
  ctx.textBaseline = "top";

  // Full-width upper media section: fills the card width while preserving aspect ratio.
  let mediaHeight = 760;
  if (media.source && media.width > 0 && media.height > 0) {
    const ratio = media.height / media.width;
    mediaHeight = Math.round(Math.max(520, Math.min(1080, cardWidth * ratio)));
  }

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cardX, cardTop, cardWidth, mediaHeight, [30, 30, 0, 0]);
  ctx.fillStyle = "#f4f5f7";
  ctx.fill();
  ctx.clip();

  if (media.source) {
    // Fill the entire width of the card without stretching or distortion.
    const scale = Math.max(cardWidth / media.width, mediaHeight / media.height);
    const drawWidth = media.width * scale;
    const drawHeight = media.height * scale;
    const drawX = cardX + (cardWidth - drawWidth) / 2;
    const drawY = cardTop + (mediaHeight - drawHeight) / 2;
    ctx.drawImage(media.source, drawX, drawY, drawWidth, drawHeight);
  } else {
    const logoWidth = 240;
    const logoHeight = logoWidth * logo.naturalHeight / logo.naturalWidth;
    ctx.drawImage(logo, cardX + (cardWidth - logoWidth) / 2, cardTop + mediaHeight / 2 - 42, logoWidth, logoHeight);
    ctx.font = font(600, 22);
    ctx.fillStyle = muted;
    ctx.textAlign = "center";
    ctx.fillText(post.videoCount > 0 ? "Video listing" : "Listing on Kova", 540, cardTop + mediaHeight / 2 + 34);
    ctx.textAlign = "left";
  }
  ctx.restore();

  // Subtle Kova cover tag overlaid on the image.
  const tagText = isProperty ? "Kova Property" : "Kova Market";
  ctx.font = font(700, 19);
  const tagWidth = ctx.measureText(tagText).width + 38;
  const tagX = cardX + 26;
  const tagY = cardTop + mediaHeight - 66;
  ctx.save();
  rounded(ctx, tagX, tagY, tagWidth, 42, 999);
  ctx.fillStyle = "rgba(18, 18, 31, 0.78)";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  ctx.fillText(tagText, tagX + 19, tagY + 21);
  ctx.restore();
  ctx.textBaseline = "top";

  // Clean information section directly underneath the image.
  const headerTop = cardTop + mediaHeight + 44;
  let cursor = headerTop;

  // Compact "Powered by [Kova]" badge aligned on the right beside title & price.
  const poweredLabel = "Powered by";
  const poweredLogoWidth = 84;
  const poweredLogoHeight = poweredLogoWidth * logo.naturalHeight / logo.naturalWidth;
  const poweredGap = 8;
  ctx.font = font(500, 17);
  const poweredTextWidth = ctx.measureText(poweredLabel).width;
  const poweredTotalWidth = poweredTextWidth + poweredGap + poweredLogoWidth;
  const poweredX = x + contentWidth - poweredTotalWidth;
  const poweredCenterY = headerTop + 26;
  ctx.save();
  ctx.fillStyle = muted;
  ctx.textBaseline = "middle";
  ctx.fillText(poweredLabel, poweredX, poweredCenterY);
  ctx.drawImage(
    logo,
    poweredX + poweredTextWidth + poweredGap,
    poweredCenterY - poweredLogoHeight / 2,
    poweredLogoWidth,
    poweredLogoHeight,
  );
  ctx.restore();
  ctx.textBaseline = "top";

  const headingWidth = contentWidth - poweredTotalWidth - 28;

  // Title / Property Type.
  const headingText = isProperty ? (post.category || post.title) : post.title;
  ctx.fillStyle = ink;
  ctx.font = font(800, 46);
  cursor = write(ctx, headingText, x, cursor, headingWidth, 56, 3) + 12;

  if (isProperty && post.category && post.title && post.title.toLowerCase() !== post.category.toLowerCase()) {
    ctx.fillStyle = "#3d3a4d";
    ctx.font = font(600, 26);
    cursor = write(ctx, post.title, x, cursor, headingWidth, 35, 2) + 10;
  }

  // Price.
  if (post.price) {
    ctx.fillStyle = forest;
    ctx.font = font(800, 42);
    cursor = write(ctx, post.price, x, cursor + 4, headingWidth, 50, 2) + 16;
  }

  // Location & listing type / condition.
  const metaLine = isProperty
    ? [post.listingType, post.location].filter(Boolean).join(" · ")
    : [post.condition, post.location].filter(Boolean).join(" · ");
  if (metaLine) {
    ctx.fillStyle = muted;
    ctx.font = font(600, 24);
    cursor = write(ctx, metaLine, x, cursor, contentWidth, 34, 2) + 12;
  }

  if (!isProperty && post.quantity !== null && post.quantity <= 0) {
    ctx.font = font(700, 21);
    ctx.fillStyle = muted;
    cursor = write(ctx, "Currently unavailable", x, cursor, contentWidth, 30, 1) + 10;
  }

  // Description section.
  if (post.description) {
    cursor += 20;
    ctx.fillStyle = ink;
    ctx.font = font(700, 19);
    ctx.fillText(isProperty ? "PROPERTY DESCRIPTION" : "ABOUT THIS PRODUCT", x, cursor);
    cursor += 34;
    ctx.font = font(400, 24);
    ctx.fillStyle = "#4b475c";
    cursor = write(ctx, post.description, x, cursor, contentWidth, 36, 4);
  }

  // Fees grid (properties).
  if (post.fees.length > 0) {
    cursor += 28;
    const width = (contentWidth - (post.fees.length - 1) * 12) / post.fees.length;
    post.fees.forEach((fee, index) => {
      const left = x + index * (width + 12);
      rounded(ctx, left, cursor, width, 88, 14);
      ctx.fillStyle = "#f4f5f7";
      ctx.fill();
      ctx.fillStyle = muted;
      ctx.font = font(500, 17);
      ctx.fillText(fee.label, left + 18, cursor + 17);
      ctx.fillStyle = ink;
      ctx.font = font(800, 24);
      const label = ctx.measureText(fee.value).width <= width - 36 ? fee.value : ellipsis(ctx, fee.value, width - 36);
      ctx.fillText(label, left + 18, cursor + 46);
    });
    cursor += 88;
  }

  const cardBottomPadding = 52;
  const totalHeight = Math.min(2400, cursor + cardBottomPadding + cardTop);
  const output = document.createElement("canvas");
  output.width = 1080;
  output.height = totalHeight;
  const outputCtx = output.getContext("2d");
  if (!outputCtx) throw new Error("Couldn’t prepare the card.");
  outputCtx.fillStyle = "#f4f5f7";
  outputCtx.fillRect(0, 0, output.width, output.height);
  rounded(outputCtx, cardX, cardTop, cardWidth, output.height - cardTop * 2, 30);
  outputCtx.fillStyle = "#ffffff";
  outputCtx.fill();
  outputCtx.save();
  rounded(outputCtx, cardX, cardTop, cardWidth, output.height - cardTop * 2, 30);
  outputCtx.clip();
  outputCtx.drawImage(canvas, 0, 0, 1080, totalHeight, 0, 0, 1080, totalHeight);
  outputCtx.restore();
  rounded(outputCtx, cardX, cardTop, cardWidth, output.height - cardTop * 2, 30);
  outputCtx.lineWidth = 1.5;
  outputCtx.strokeStyle = "rgba(26, 26, 46, 0.08)";
  outputCtx.stroke();

  const blob = await new Promise<Blob>((resolve, reject) => {
    output.toBlob(
      (value) => value ? resolve(value) : reject(new Error("Couldn’t export the card. Please try again.")),
      "image/png",
    );
  });
  const slug = post.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "listing";
  return {
    blob,
    file: new File([blob], `kova-${slug}.png`, { type: "image/png" }),
    url: URL.createObjectURL(blob),
    note: media.note,
  };
}

export function whatsappShareUrl(url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${CAPTURE_MESSAGE}\n${url}`)}`;
}

export function supportsFileShare(file: File): boolean {
  try {
    return typeof navigator.share === "function"
      && typeof navigator.canShare === "function"
      && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function copyCapture(blob: Blob): Promise<void> {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error("Image copying isn’t supported here. Download the image and attach it in WhatsApp instead.");
  }
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}
