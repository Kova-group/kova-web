import type { PriceBreakdown as PriceBreakdownData } from "@/lib/share/data";
import styles from "./Showroom.module.css";

function feeRateLabel(rate: number | null): string {
  if (rate === null || !Number.isFinite(rate)) return "";
  const formatted = Number.isInteger(rate) ? String(rate) : String(Number(rate.toFixed(2)));
  return ` (${formatted}%)`;
}

/**
 * Buyer-facing product price breakdown: item price, platform fee and total.
 * Hidden entirely for legacy listings or when the platform fee is zero.
 */
export function PriceBreakdown({ breakdown, embedded = false }: {
  breakdown: PriceBreakdownData | null;
  embedded?: boolean;
}) {
  if (!breakdown || !breakdown.hasFee) return null;
  return (
    <div className={`${styles.priceBreakdown}${embedded ? ` ${styles.priceBreakdownEmbedded}` : ""}`}>
      <dl className={styles.priceBreakdownRows}>
        <div>
          <dt>Item price</dt>
          <dd>{breakdown.itemPrice}</dd>
        </div>
        <div>
          <dt>Platform fee{feeRateLabel(breakdown.feeRatePercent)}</dt>
          <dd>{breakdown.platformFee}</dd>
        </div>
      </dl>
      <p className={styles.priceBreakdownTotal}>
        <span>Total</span>
        <strong>{breakdown.total}</strong>
      </p>
    </div>
  );
}
