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

function captureHighResVideoFrame(url: string): Promise<{ source: HTMLCanvasElement; width: number; height: number } | null> {
  return new Promise((resolve) => {
    if (typeof document === "undefined" || !url) {
      resolve(null);
      return;
    }

    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.preload = "auto";
    video.crossOrigin = "anonymous";

    let settled = false;
    const cleanup = () => {
      window.clearTimeout(timer);
      video.onloadedmetadata = null;
      video.onseeked = null;
      video.onloadeddata = null;
      video.onerror = null;
      video.removeAttribute("src");
      try {
        video.load();
      } catch {
        // Ignore teardown issues.
      }
    };

    const finish = (value: { source: HTMLCanvasElement; width: number; height: number } | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };

    const draw = () => {
      if (settled || !video.videoWidth || !video.videoHeight) return;
      try {
        const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        // Ensure the frame is CORS-clean before returning it.
        ctx.getImageData(0, 0, 1, 1);
        finish({ source: canvas, width: canvas.width, height: canvas.height });
      } catch {
        finish(null);
      }
    };

    const timer = window.setTimeout(() => {
      if (video.readyState >= 2) draw();
      else finish(null);
    }, 10000);

    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const target = duration > 0 ? Math.min(0.25, duration * 0.1) : 0.1;
      try {
        video.currentTime = target;
      } catch {
        if (video.readyState >= 2) draw();
      }
    };
    video.onseeked = draw;
    video.onloadeddata = () => {
      if (video.currentTime === 0 && video.readyState >= 2) draw();
    };
    video.onerror = () => finish(null);

    video.src = url;
    try {
      video.load();
    } catch {
      finish(null);
    }
  });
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
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(active, 0, 0, canvas.width, canvas.height);
          ctx.getImageData(0, 0, 1, 1);
          return { source: canvas, width: canvas.width, height: canvas.height, note };
        }
      } catch {
        // Fall through to high-res frame extraction or genuine photo.
      }
    }
    const highRes = await captureHighResVideoFrame(activeUrl || "");
    if (highRes) {
      return { source: highRes.source, width: highRes.width, height: highRes.height, note };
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

  // 3. Video-only listing (extract a crisp full-res frame instead of the small 480px card thumbnail).
  const firstVideo = post.media.find((item) => item.type === "video");
  if (firstVideo) {
    const highRes = await captureHighResVideoFrame(firstVideo.url);
    if (highRes) {
      return { source: highRes.source, width: highRes.width, height: highRes.height, note: null };
    }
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

  const exportScale = 1.5;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(1080 * exportScale);
  canvas.height = Math.round(2400 * exportScale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn’t create the card. Please try another browser.");
  ctx.scale(exportScale, exportScale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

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

  const headerFees = isProperty
    ? post.fees.filter((fee) => fee.label === "Agent fee" || fee.label === "Inspection fee")
    : [];
  const remainingFees = isProperty
    ? post.fees.filter((fee) => fee.label !== "Agent fee" && fee.label !== "Inspection fee")
    : post.fees;

  const rightColWidth = headerFees.length > 0 ? Math.max(poweredTotalWidth, 310) : poweredTotalWidth;
  const headingWidth = contentWidth - rightColWidth - 28;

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

  // Well-designed Agent Fee & Inspection Fee card on the right beside title & price.
  if (headerFees.length > 0) {
    const feeBoxX = x + contentWidth - rightColWidth;
    const feeBoxY = headerTop + 56;
    const rowHeight = 40;
    const boxPadY = 12;
    const feeBoxHeight = boxPadY * 2 + headerFees.length * rowHeight;

    ctx.save();
    rounded(ctx, feeBoxX, feeBoxY, rightColWidth, feeBoxHeight, 16);
    ctx.fillStyle = "#f7f8f9";
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = "rgba(26, 26, 46, 0.09)";
    ctx.stroke();

    headerFees.forEach((fee, index) => {
      const rowY = feeBoxY + boxPadY + index * rowHeight;
      if (index > 0) {
        ctx.strokeStyle = "rgba(26, 26, 46, 0.07)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(feeBoxX + 16, rowY);
        ctx.lineTo(feeBoxX + rightColWidth - 16, rowY);
        ctx.stroke();
      }
      ctx.textBaseline = "middle";
      const midY = rowY + rowHeight / 2;
      ctx.font = font(600, 15);
      ctx.fillStyle = muted;
      ctx.textAlign = "left";
      ctx.fillText(fee.label, feeBoxX + 16, midY);

      ctx.font = font(800, 18);
      ctx.fillStyle = ink;
      ctx.textAlign = "right";
      ctx.fillText(fee.value, feeBoxX + rightColWidth - 16, midY);
    });
    ctx.restore();
    ctx.textBaseline = "top";
    ctx.textAlign = "left";

    cursor = Math.max(cursor, feeBoxY + feeBoxHeight + 18);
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

  // Remaining fees grid (e.g. Caution fee).
  if (remainingFees.length > 0) {
    cursor += 28;
    const width = (contentWidth - (remainingFees.length - 1) * 12) / remainingFees.length;
    remainingFees.forEach((fee, index) => {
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
  output.width = Math.round(1080 * exportScale);
  output.height = Math.round(totalHeight * exportScale);
  const outputCtx = output.getContext("2d");
  if (!outputCtx) throw new Error("Couldn’t prepare the card.");
  outputCtx.scale(exportScale, exportScale);
  outputCtx.imageSmoothingEnabled = true;
  outputCtx.imageSmoothingQuality = "high";
  outputCtx.fillStyle = "#f4f5f7";
  outputCtx.fillRect(0, 0, 1080, totalHeight);
  rounded(outputCtx, cardX, cardTop, cardWidth, totalHeight - cardTop * 2, 30);
  outputCtx.fillStyle = "#ffffff";
  outputCtx.fill();
  outputCtx.save();
  rounded(outputCtx, cardX, cardTop, cardWidth, totalHeight - cardTop * 2, 30);
  outputCtx.clip();
  outputCtx.drawImage(
    canvas,
    0,
    0,
    canvas.width,
    Math.round(totalHeight * exportScale),
    0,
    0,
    1080,
    totalHeight,
  );
  outputCtx.restore();
  rounded(outputCtx, cardX, cardTop, cardWidth, totalHeight - cardTop * 2, 30);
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
