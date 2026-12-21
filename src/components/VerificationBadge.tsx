import React from "react";
import { BadgeCheck, Clock } from "lucide-react";
import type { VerificationStatus, VerificationTier } from "@/lib/types";

export function VerificationBadge({
  status,
  tier,
  variant = "pill",
}: {
  status: VerificationStatus;
  /** Backend verification tier; drives the checkmark colour (STANDARD blue, GOLD amber). */
  tier?: VerificationTier | null;
  variant?: "pill" | "inline";
}) {
  // Never display a verified badge for unverified, rejected, or suspended vendors
  if (status === "verified") {
    const tierClass =
      tier === "GOLD"
        ? "vendor-pill--verified-gold"
        : tier === "STANDARD"
          ? "vendor-pill--verified-standard"
          : "vendor-pill--verified";
    const title = tier === "GOLD" ? "Gold Verified Kova Vendor" : "Verified Kova Vendor";
    return (
      <span className={`vendor-pill ${tierClass}`} title={title}>
        <BadgeCheck size={14} aria-hidden="true" />
        Verified Vendor
      </span>
    );
  }

  if (status === "pending") {
    return (
      <span
        className="vendor-pill vendor-pill--pending"
        title="Verification Pending"
      >
        <Clock size={14} aria-hidden="true" />
        Verification Pending
      </span>
    );
  }

  return null;
}
