/**
 * Browser-side analytics for Kova web.
 *
 * Sends only the web-beacon allow-list accepted by
 * `POST /api/v1/public/analytics/events` in kova-backend
 * (`WEB_BEACON_EVENT_NAMES` in `src/Analytics/analytics.events.ts`):
 *   storefront_view, product_view, app_handoff_click, share_click, search_submit
 *
 * Events are batched (max 20 per request), flushed with `sendBeacon` as a
 * text/plain JSON blob (falling back to `fetch` with `keepalive`), sent
 * without credentials and never retried. Failures are swallowed: analytics
 * must never block or interrupt the page.
 */

export const WEB_EVENT_NAMES = [
  "storefront_view",
  "product_view",
  "app_handoff_click",
  "share_click",
  "search_submit",
] as const;

export type WebEventName = (typeof WEB_EVENT_NAMES)[number];

export type WebEventMetadata = Record<string, string | number | boolean>;

export type TrackWebEventInput = {
  name: WebEventName;
  merchantId?: string | null;
  postId?: string | null;
  metadata?: Record<string, unknown>;
};

export type WebAnalyticsEvent = {
  clientEventId: string;
  name: WebEventName;
  source: "web";
  platform: "web";
  merchantId?: string;
  postId?: string;
  metadata?: WebEventMetadata;
};

const DEFAULT_API_BASE = "https://api.kovadml.com/api/v1";
// Static `process.env.NEXT_PUBLIC_*` access so Next inlines it in the client bundle.
const API_BASE = (
  (process.env.NEXT_PUBLIC_KOVA_API_BASE_URL ?? "").trim() || DEFAULT_API_BASE
).replace(/\/+$/, "");

const PUBLIC_ANALYTICS_PATH = "/public/analytics/events";
const MAX_BATCH_SIZE = 20;
const MAX_METADATA_KEYS = 10;
const MAX_METADATA_JSON_LENGTH = 1024;
const MAX_METADATA_KEY_LENGTH = 40;
const MAX_METADATA_VALUE_LENGTH = 200;
const SAFE_ANALYTICS_ID = /^[A-Za-z0-9_-]{1,64}$/;
const SAFE_METADATA_KEY = /^[A-Za-z][A-Za-z0-9_]*$/;

const BLOCKED_METADATA_KEYS = new Set([
  "query", "q", "search", "email", "phone", "phonenumber", "password", "token", "name", "content", "message",
]);

const WEB_EVENT_NAME_SET = new Set<string>(WEB_EVENT_NAMES);

let queue: WebAnalyticsEvent[] = [];
let flushScheduled = false;

function uuid(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  // RFC 4122 version 4 variant, matching z.uuid() on the backend.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

function safeAnalyticsId(value: string | null | undefined): string | undefined {
  return typeof value === "string" && SAFE_ANALYTICS_ID.test(value) ? value : undefined;
}

function metadataValue(value: unknown): string | number | boolean | undefined {
  if (typeof value === "string") return value.trim().slice(0, MAX_METADATA_VALUE_LENGTH);
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "boolean") return value;
  return undefined;
}

/** Mirrors backend metadata rules: <=10 keys, blocked keys removed, JSON <=1024 chars. */
export function sanitizeAnalyticsMetadata(
  input: Record<string, unknown> | undefined,
): WebEventMetadata | undefined {
  if (!input || typeof input !== "object") return undefined;
  const clean: WebEventMetadata = {};
  for (const [rawKey, rawValue] of Object.entries(input)) {
    if (Object.keys(clean).length >= MAX_METADATA_KEYS) break;
    const key = rawKey.trim();
    if (!key || key.length > MAX_METADATA_KEY_LENGTH) continue;
    if (!SAFE_METADATA_KEY.test(key)) continue;
    if (BLOCKED_METADATA_KEYS.has(key.toLowerCase())) continue;
    const value = metadataValue(rawValue);
    if (value === undefined) continue;
    clean[key] = value;
    if (JSON.stringify(clean).length > MAX_METADATA_JSON_LENGTH) {
      delete clean[key];
    }
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

function sendEventBatch(events: WebAnalyticsEvent[]): void {
  if (events.length === 0) return;
  const url = `${API_BASE}${PUBLIC_ANALYTICS_PATH}`;
  const body = JSON.stringify({ events });

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "text/plain;charset=UTF-8" });
      if (navigator.sendBeacon(url, blob)) return;
    }
  } catch {
    // Fall through to fetch below.
  }

  try {
    if (typeof fetch === "function") {
      void fetch(url, {
        method: "POST",
        body,
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        credentials: "omit",
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Analytics must never interrupt the page.
  }
}

/** Send everything currently queued as batches of at most 20 events. */
export function flushWebEvents(): void {
  const pending = queue;
  queue = [];
  for (let index = 0; index < pending.length; index += MAX_BATCH_SIZE) {
    sendEventBatch(pending.slice(index, index + MAX_BATCH_SIZE));
  }
}

function scheduleFlush(): void {
  if (flushScheduled) return;
  flushScheduled = true;
  const run = () => {
    flushScheduled = false;
    flushWebEvents();
  };
  if (typeof queueMicrotask === "function") queueMicrotask(run);
  else void Promise.resolve().then(run);
}

/**
 * Queue one web analytics event. No-op on the server, for unknown event
 * names, and whenever anything goes wrong.
 */
export function trackWebEvent(input: TrackWebEventInput): void {
  try {
    if (typeof window === "undefined" || typeof navigator === "undefined") return;
    if (!input || !WEB_EVENT_NAME_SET.has(input.name)) return;

    const event: WebAnalyticsEvent = {
      clientEventId: uuid(),
      name: input.name,
      source: "web",
      platform: "web",
    };
    const merchantId = safeAnalyticsId(input.merchantId);
    const postId = safeAnalyticsId(input.postId);
    if (merchantId) event.merchantId = merchantId;
    if (postId) event.postId = postId;
    const metadata = sanitizeAnalyticsMetadata(input.metadata);
    if (metadata) event.metadata = metadata;

    queue.push(event);
    if (queue.length >= MAX_BATCH_SIZE) flushWebEvents();
    else scheduleFlush();
  } catch {
    // Never block the interface on analytics.
  }
}
