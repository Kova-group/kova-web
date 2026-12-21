import React from "react";
import type { Vendor } from "@/lib/types";

interface KovaFooterProps {
  vendor?: Pick<
    Vendor,
    "username" | "fullName" | "categoryBadge" | "bio" | "role"
  > | null;
}

function getVendorFooterDisplayName(
  vendor?: Pick<Vendor, "username" | "fullName"> | null
): string {
  const raw = (vendor?.fullName || vendor?.username || "Novi Mart")
    .trim()
    .replace(/^@+/, "");
  if (!raw || raw.toLowerCase() === "novimart") {
    return "Novi Mart";
  }
  return raw;
}

export function KovaFooter({ vendor }: KovaFooterProps = {}) {
  const vendorName = getVendorFooterDisplayName(vendor);

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-split-row">
          <span className="footer-vendor-name">{vendorName}</span>

          <div className="footer-powered" aria-label="Powered by Kova">
            <span>Powered by</span>
            <img
              src="/brand/kova-logo-main.svg"
              alt="Kova"
              width={44}
              height={11}
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </footer>
  );
}
