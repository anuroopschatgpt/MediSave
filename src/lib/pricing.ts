import { getSettings, type PlatformSettings } from "@/lib/settings";

export interface PriceBreakdown {
  originalPrice: number;
  discountAmount: number;
  finalAmount: number; // discounted service price
  platformFee: number;
  tax: number;
  totalCharged: number; // what the customer pays online (0 for pay-at-agency)
  bookingFee: number; // optional pay-at-agency reservation fee (shown separately, never the service payment)
  commissionPct: number;
  commissionAmount: number;
  settlementAmount: number; // agency earning
  taxLabel: string;
}

/**
 * Computes the itemized amounts for a booking.
 * - ONLINE: customer pays finalAmount + platformFee + tax(on fee) via MediSave.
 *   Agency settlement = finalAmount − commission.
 * - PAY_AT_AGENCY: MediSave collects nothing (bookingFee, if configured, is separate
 *   and never represented as the agency service payment).
 */
export function computeBreakdown(
  originalPrice: number,
  discountedPrice: number,
  payRoute: "ONLINE" | "PAY_AT_AGENCY",
  settings?: PlatformSettings
): PriceBreakdown {
  const s = settings;
  const discountAmount = Math.max(0, originalPrice - discountedPrice);
  const finalAmount = discountedPrice;
  let platformFee = 0;
  let tax = 0;
  let totalCharged = 0;
  let bookingFee = 0;
  let commissionAmount = 0;
  let settlementAmount = 0;

  if (payRoute === "ONLINE") {
    platformFee = s?.platformFeePaise ?? 0;
    tax = Math.round((platformFee * (s?.taxPct ?? 0)) / 100);
    totalCharged = finalAmount + platformFee + tax;
    commissionAmount = Math.round((finalAmount * (s?.commissionPct ?? 0)) / 100);
    settlementAmount = finalAmount - commissionAmount;
  } else {
    bookingFee = s?.bookingFeePaise ?? 0;
    totalCharged = bookingFee; // only the (optional) booking fee is charged online, shown separately
    settlementAmount = 0;
  }

  return {
    originalPrice,
    discountAmount,
    finalAmount,
    platformFee,
    tax,
    totalCharged,
    bookingFee,
    commissionPct: s?.commissionPct ?? 0,
    commissionAmount,
    settlementAmount,
    taxLabel: s?.taxLabel ?? "GST",
  };
}
