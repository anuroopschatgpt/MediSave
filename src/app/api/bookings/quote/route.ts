import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { getSettings } from "@/lib/settings";
import { computeBreakdown } from "@/lib/pricing";
import { validateCoupon } from "@/lib/coupon";
import { PAY_ROUTES } from "@/lib/constants";

// POST /api/bookings/quote — checkout price preview (Finding 22).
// Returns the SAME itemised breakdown the booking POST will charge, so the
// step-4 total and the gateway amount match to the paisa. No booking created.
//
// Pricing modes:
// 1. Walk-in bill discount  — agencySlug + billAmountPaise: the agency's
//    predetermined % (10/15/20) is applied to the ENTERED bill amount.
// 2. Offer bill discount    — offerId + billAmountPaise: the offer's
//    predetermined % (10/15/20) is applied to the ENTERED bill amount.
// 3. Offer listed price     — offerId only: legacy fallback (not used by the UI).
export async function POST(req: Request) {
  try {
    await requireUser();
    const body = await readJson<{ offerId?: string; agencySlug?: string; billAmountPaise?: number; payRoute?: string; couponCode?: string }>(req);

    const payRoute = body.payRoute === PAY_ROUTES.PAY_AT_AGENCY ? PAY_ROUTES.PAY_AT_AGENCY : PAY_ROUTES.ONLINE;
    const settings = await getSettings();

    // ── Bill-discount quotes (walk-in by agency slug, or bill on an offer) ────
    if (body.agencySlug || typeof body.billAmountPaise === "number") {
      const bill = typeof body.billAmountPaise === "number" ? body.billAmountPaise : null;
      if (body.agencySlug) {
        // ── Mode 1: walk-in bill discount ──
        if (!bill) return fail("Provide both the agency and the bill amount to quote the walk-in discount.", 422);
        const agency = await db.agency.findUnique({ where: { slug: body.agencySlug } });
        if (!agency || agency.status !== "APPROVED") return fail("This agency is not available on MediSave.", 404);
        if (!agency.billDiscountPct || ![10, 15, 20].includes(agency.billDiscountPct)) {
          return fail("This agency does not offer a walk-in bill discount.", 422);
        }
        if (!Number.isInteger(bill) || bill < 10_000 || bill > 50_000_000) {
          return fail("Enter a bill amount between ₹100 and ₹5,00,000.", 422);
        }
        const discountAmount = Math.round((bill * agency.billDiscountPct) / 100);
        const finalW = bill - discountAmount;
        const baseW = computeBreakdown(bill, finalW, payRoute, settings);
        const breakdownW = {
          ...baseW,
          finalAmount: finalW,
          totalCharged: payRoute === "ONLINE" ? finalW + baseW.platformFee + baseW.tax : (settings.bookingFeePaise ?? 0),
          couponCode: null,
          couponDiscount: 0,
        };
        return ok({
          payRoute,
          breakdown: breakdownW,
          discountPct: agency.billDiscountPct,
          payNote:
            payRoute === "PAY_AT_AGENCY"
              ? `You will pay ₹${(finalW / 100).toLocaleString("en-IN")} directly to ${agency.name} when you visit. MediSave does not collect this payment.`
              : null,
        });
      }

      // ── Mode 2: offer's predetermined % applied to the entered bill amount ──
      if (!bill) return fail("Provide the bill amount to quote the discount.", 422);
      const offer = await db.offer.findUnique({ where: { id: body.offerId ?? "" }, include: { agency: { select: { name: true } } } });
      if (!offer || offer.status !== "ACTIVE" || offer.expiresAt < new Date()) {
        return fail("This offer is no longer available.", 404);
      }
      if (offer.payRoute !== "BOTH" && offer.payRoute !== payRoute) {
        return fail(`This offer only supports ${offer.payRoute === "ONLINE" ? "online payment" : "pay at agency"}.`, 422);
      }
      if (![10, 15, 20].includes(offer.discountPct)) {
        return fail("This offer's discount cannot be applied to a bill amount.", 422);
      }
      if (!Number.isInteger(bill) || bill < 10_000 || bill > 50_000_000) {
        return fail("Enter a bill amount between ₹100 and ₹5,00,000.", 422);
      }
      const discountO = Math.round((bill * offer.discountPct) / 100);
      const finalO = bill - discountO;
      const baseO = computeBreakdown(bill, finalO, payRoute, settings);
      const breakdownO = {
        ...baseO,
        finalAmount: finalO,
        totalCharged: payRoute === "ONLINE" ? finalO + baseO.platformFee + baseO.tax : (settings.bookingFeePaise ?? 0),
        couponCode: null,
        couponDiscount: 0,
      };
      return ok({
        payRoute,
        breakdown: breakdownO,
        discountPct: offer.discountPct,
        payNote:
          payRoute === "PAY_AT_AGENCY"
            ? `You will pay ₹${(finalO / 100).toLocaleString("en-IN")} directly to ${offer.agency.name} when you visit. MediSave does not collect this payment.`
            : null,
      });
    }

    // ── Mode 3: legacy listed-price quote (offerId only) ───────────────────────
    const offer = await db.offer.findUnique({ where: { id: body.offerId ?? "" }, include: { agency: { select: { name: true } } } });
    if (!offer || offer.status !== "ACTIVE" || offer.expiresAt < new Date()) {
      return fail("This offer is no longer available.", 404);
    }

    if (offer.payRoute !== "BOTH" && offer.payRoute !== payRoute) {
      return fail(`This offer only supports ${offer.payRoute === "ONLINE" ? "online payment" : "pay at agency"}.`, 422);
    }

    const base = computeBreakdown(offer.originalPrice, offer.discountedPrice, payRoute, settings);
    const { couponDiscount, error: couponError, coupon } = await validateCoupon(body.couponCode, base.finalAmount, payRoute);
    if (couponError) return fail(couponError, 422);

    const finalAmount = base.finalAmount - couponDiscount;
    const breakdown = {
      ...base,
      finalAmount,
      platformFee: base.platformFee,
      tax: base.tax,
      totalCharged: payRoute === "ONLINE" ? finalAmount + base.platformFee + base.tax : (settings.bookingFeePaise ?? 0),
      couponCode: coupon?.code ?? null,
      couponDiscount,
    };

    return ok({
      payRoute,
      breakdown,
      payNote:
        payRoute === "PAY_AT_AGENCY"
          ? `You will pay ₹${(finalAmount / 100).toLocaleString("en-IN")} directly to ${offer.agency.name} when you visit. MediSave does not collect this payment.`
          : null,
    });
  } catch (err) {
    return handleError(err);
  }
}
