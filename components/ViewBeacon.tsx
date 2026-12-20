"use client";

import { useEffect, useRef } from "react";

import { trackWebEvent, type WebEventName } from "@/lib/analytics";

type ViewEventName = Extract<WebEventName, "storefront_view" | "product_view">;

/**
 * Client view beacon for resolved legacy www share pages. Mount only once on
 * a resolved page: subdomain pages get their views from the server-emitted
 * storefront GETs and must not mount this.
 */
export function ViewBeacon({ name, merchantId, postId }: {
  name: ViewEventName;
  merchantId?: string | null;
  postId?: string | null;
}) {
  const lastTracked = useRef<string | null>(null);

  useEffect(() => {
    const eventKey = `${name}:${merchantId ?? ""}:${postId ?? ""}`;
    if (lastTracked.current === eventKey) return;
    lastTracked.current = eventKey;
    trackWebEvent({ name, merchantId, postId });
  }, [merchantId, name, postId]);

  return null;
}
