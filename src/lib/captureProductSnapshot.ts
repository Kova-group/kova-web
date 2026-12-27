import type { Product, Vendor } from "./types";
import {
  formatBusinessName,
  formatKoboAsNaira,
  formatListingTitle,
  formatNaira,
} from "./format";

export const WHATSAPP_SHARE_MESSAGE = "I'm interested in this.";

export interface CaptureSnapshotResult {
  ok: boolean;
  dataUrl?: string;
  fileName?: string;
  capturedMediaSrc?: string;
}

function captureActiveVideoFrame(): string | null {
  if (typeof document === "undefined") return null;
  const video = document.querySelector<HTMLVideoElement>(
    "video.kova-video-element"
  );
  if (
    !video ||
    video.readyState < 2 ||
    video.videoWidth <= 0 ||
    video.videoHeight <= 0
  ) {
    return null;
  }

  try {
    const frameCanvas = document.createElement("canvas");
    frameCanvas.width = video.videoWidth;
    frameCanvas.height = video.videoHeight;
    const frameCtx = frameCanvas.getContext("2d");
    if (!frameCtx) return null;
    frameCtx.drawImage(video, 0, 0, frameCanvas.width, frameCanvas.height);
    return frameCanvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(/\s+/);
  let line = "";
  let lineCount = 0;
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lineCount += 1;
      if (lineCount === maxLines) {
        ctx.fillText(
          `${line.slice(0, Math.max(0, line.length - 1))}…`,
          x,
          currentY
        );
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function captureProductSnapshot(params: {
  product: Product;
  vendor: Vendor;
  productUrl: string;
}): Promise<CaptureSnapshotResult> {
  if (typeof window === "undefined") return { ok: false };

  const { product, vendor, productUrl } = params;
  const displayTitle = formatListingTitle(product);
  const vendorHandle = formatBusinessName(vendor.fullName);
  const priceText = `${product.priceKobo !== undefined
    ? formatKoboAsNaira(product.priceKobo)
    : formatNaira(product.price)}${
    product.pricePeriod
      ? ` / ${product.pricePeriod.replace(/^Per\s+/i, "")}`
      : ""
  }`;
  const isProperty =
    product.category.toLowerCase().includes("propert") ||
    product.category.toLowerCase().includes("apartment");

  const width = 900;
  const height = 1260;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { ok: false };

  // Clean bright white card matching the product details sheet design
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 28);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header: Vendor on left, Powered by Kova on right
  ctx.fillStyle = "#111827";
  ctx.font = '700 25px "Nunito Sans", system-ui, -apple-system, sans-serif';
  ctx.fillText(vendorHandle, 68, 84);

  ctx.fillStyle = "#6b7280";
  ctx.font = '600 18px "Nunito Sans", system-ui, -apple-system, sans-serif';
  const brandLabel = "Powered by Kova";
  const brandW = ctx.measureText(brandLabel).width;
  ctx.fillText(brandLabel, width - 68 - brandW, 82);

  // Product Media (natural proportions, no distortion)
  const imgX = 68;
  const imgY = 112;
  const imgW = width - 136;
  const imgH = 510;

  ctx.save();
  drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 22);
  ctx.fillStyle = "#f8f9fa";
  ctx.fill();
  ctx.clip();

  const videoFrameSrc = product.isVideo ? captureActiveVideoFrame() : null;
  const mediaSrc =
    videoFrameSrc || product.images[0] || "/listings/flat-exterior.jpg";
  const img = await loadImage(mediaSrc);
  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const scale = Math.min(imgW / img.naturalWidth, imgH / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const dx = imgX + (imgW - drawW) / 2;
    const dy = imgY + (imgH - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  }
  ctx.restore();

  drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 22);
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Category Pill
  let cursorY = 664;
  ctx.font = '700 18px "Nunito Sans", system-ui, -apple-system, sans-serif';
  const catText = product.category;
  const catPadW = ctx.measureText(catText).width + 32;
  drawRoundedRect(ctx, 68, cursorY - 26, catPadW, 34, 17);
  ctx.fillStyle = "#f3f4f6";
  ctx.fill();
  ctx.fillStyle = "#374151";
  ctx.fillText(catText, 84, cursorY - 3);
  cursorY += 44;

  // Product Title
  ctx.fillStyle = "#111827";
  ctx.font = '700 35px "Nunito Sans", system-ui, -apple-system, sans-serif';
  cursorY = drawWrappedText(ctx, displayTitle, 68, cursorY, imgW, 44, 2);

  // Price
  ctx.fillStyle = "#248740";
  ctx.font = '800 37px "Nunito Sans", system-ui, -apple-system, sans-serif';
  ctx.fillText(priceText, 68, cursorY + 14);
  cursorY += 56;

  // Location & Condition / Property Fees (No internal Product ID)
  ctx.fillStyle = "#4b5563";
  ctx.font = '600 20px "Nunito Sans", system-ui, -apple-system, sans-serif';
  const metaLine = isProperty
    ? `${product.location}  ·  Inspection: ${product.inspectionFeeDisplayKobo !== undefined
        ? formatKoboAsNaira(product.inspectionFeeDisplayKobo)
        : formatNaira(product.inspectionFee ?? 0)}  ·  Agent: ${product.agentFeeDisplayKobo !== undefined
        ? formatKoboAsNaira(product.agentFeeDisplayKobo)
        : formatNaira(product.agentFee ?? 0)}`
    : `${product.location}  ·  Condition: ${product.condition}`;
  cursorY = drawWrappedText(ctx, metaLine, 68, cursorY, imgW, 28, 2);
  cursorY += 12;

  // Description
  ctx.fillStyle = "#6b7280";
  ctx.font = '400 20px "Nunito Sans", system-ui, -apple-system, sans-serif';
  cursorY = drawWrappedText(ctx, product.description, 68, cursorY, imgW, 30, 3);
  cursorY += 16;

  // Product Link Box (No internal Product ID)
  const boxY = Math.min(cursorY, height - 182);
  drawRoundedRect(ctx, 68, boxY, imgW, 114, 16);
  ctx.fillStyle = "#f8f9fa";
  ctx.fill();
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#6b7280";
  ctx.font = '700 16px "Nunito Sans", system-ui, -apple-system, sans-serif';
  ctx.fillText("PRODUCT LINK", 92, boxY + 36);

  ctx.fillStyle = "#111827";
  ctx.font = '600 20px "Nunito Sans", system-ui, -apple-system, sans-serif';
  drawWrappedText(ctx, productUrl, 92, boxY + 72, imgW - 48, 26, 2);

  const dataUrl = canvas.toDataURL("image/png");
  const safeSlug = displayTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const fileName = `kova-${safeSlug || "product"}.png`;

  return {
    ok: true,
    dataUrl,
    fileName,
    capturedMediaSrc: videoFrameSrc ?? undefined,
  };
}

export function buildWhatsAppShareUrl(): string {
  return `https://wa.me/?text=${encodeURIComponent(WHATSAPP_SHARE_MESSAGE)}`;
}

export async function shareCapturedProductOnWhatsApp(params: {
  dataUrl: string;
  fileName: string;
}): Promise<void> {
  const { dataUrl, fileName } = params;
  const message = WHATSAPP_SHARE_MESSAGE;

  let blob: Blob | null = null;
  try {
    const response = await fetch(dataUrl);
    blob = await response.blob();
  } catch {
    blob = null;
  }

  // On mobile devices supporting Web Share Level 2 file sharing, attach ONLY the
  // captured product/video image and the exact message "I'm interested in this."
  if (
    blob &&
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function"
  ) {
    try {
      const file = new File([blob], fileName, { type: "image/png" });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          text: message,
          files: [file],
        });
        return;
      }
    } catch (err) {
      // If the user explicitly cancelled native share, don't force another window
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
    }
  }

  // On desktop/fallback browsers where wa.me cannot attach local image files via URL,
  // copy the captured PNG image to the clipboard (when supported) and open WhatsApp
  // with strictly "I'm interested in this." ready for the user to choose a contact.
  if (
    blob &&
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === "function" &&
    typeof ClipboardItem !== "undefined"
  ) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
    } catch {
      // Clipboard image write is best-effort only
    }
  }

  window.open(buildWhatsAppShareUrl(), "_blank", "noopener,noreferrer");
}
