import { db } from "@/lib/db";

/**
 * Shared coupon validation — used by POST /api/bookings (authoritative at
 * confirm time) and POST /api/bookings/quote (checkout price preview).
 * Keep both call sites on this one implementation so a preview can never
 * drift from what confirm actually charges.
 */
export async function validateCoupon(code: string | undefined, finalAmount: number, payRoute: string) {
  if (!code) return { coupon: null, couponDiscount: 0, error: null as string | null };
  const coupon = await db.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (!coupon || !coupon.active) return { coupon: null, couponDiscount: 0, error: "This coupon code is not valid." };
  const now = new Date();
  if (coupon.validFrom > now || coupon.validTo < now) return { coupon: null, couponDiscount: 0, error: "This coupon has expired." };
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return { coupon: null, couponDiscount: 0, error: "This coupon has been fully redeemed." };
  if (coupon.appliesTo !== "BOTH" && coupon.appliesTo !== payRoute) return { coupon: null, couponDiscount: 0, error: `This coupon applies to ${coupon.appliesTo === "ONLINE" ? "online payments" : "pay-at-agency bookings"} only.` };
  if (coupon.minAmount && finalAmount < coupon.minAmount) return { coupon: null, couponDiscount: 0, error: `This coupon requires a minimum amount of ₹${coupon.minAmount / 100}.` };
  let discount = coupon.type === "FLAT" ? coupon.value : Math.round((finalAmount * coupon.value) / 100);
  if (coupon.type === "PERCENT" && coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(discount, finalAmount);
  return { coupon, couponDiscount: discount, error: null };
}
