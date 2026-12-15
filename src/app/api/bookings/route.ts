import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError, readJson, isValidIndianPhone, isValidEmail } from "@/lib/api";
import { getSettings } from "@/lib/settings";
import { computeBreakdown } from "@/lib/pricing";
import { validateCoupon } from "@/lib/coupon";
import { bookingReference, voucherCode, gatewayOrderId } from "@/lib/ids";
import { PAY_ROUTES, BOOKING_STATUS, PAYMENT_STATUS, MEDICAL_DISCLAIMER, WALKIN_OFFER_TITLE } from "@/lib/constants";
import { notifyNewBooking } from "@/lib/automations";
import { publicAgency } from "@/lib/serialize";

interface CreateBookingBody {
  offerId?: string;
  agencySlug?: string;      // walk-in bill-discount flow — agency resolved by slug
  billAmountPaise?: number; // customer-entered bill amount (walk-in OR offer bill discount)
  payRoute?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  visitDate?: string;
  couponCode?: string;
}

// Walk-in bill-discount anchor offer — one per agency, created lazily, kept out of
// marketing listings by its reserved title (UI renders the discount from Agency.billDiscountPct).
const WALKIN_TITLE = WALKIN_OFFER_TITLE;
const WALKIN_MIN = 10_000;        // ₹100
const WALKIN_MAX = 50_000_000;    // ₹5,00,000

async function resolveWalkinContext(agencySlug: string, billAmountPaise: number) {
  const agency = await db.agency.findUnique({ where: { slug: agencySlug } });
  if (!agency || agency.status !== "APPROVED") {
    return { error: "This agency is not available on MediSave.", status: 404 as const };
  }
  if (!agency.billDiscountPct || ![10, 15, 20].includes(agency.billDiscountPct)) {
    return { error: "This agency does not offer a walk-in bill discount.", status: 422 as const };
  }
  if (!Number.isInteger(billAmountPaise) || billAmountPaise < WALKIN_MIN || billAmountPaise > WALKIN_MAX) {
    return { error: "Enter a bill amount between ₹100 and ₹5,00,000.", status: 422 as const };
  }
  // Deterministic discount from the agency's predetermined percentage
  const discountAmount = Math.round((billAmountPaise * agency.billDiscountPct) / 100);
  const finalAmount = billAmountPaise - discountAmount;
  // Anchor offer (ACTIVE) so Booking.offerId stays satisfied
  let anchor = await db.offer.findFirst({ where: { agencyId: agency.id, title: WALKIN_TITLE, status: "ACTIVE" } });
  if (!anchor) {
    anchor = await db.offer.create({
      data: {
        agencyId: agency.id,
        categoryId: agency.categoryId,
        title: WALKIN_TITLE,
        description: `Flat ${agency.billDiscountPct}% off on your total bill amount at ${agency.name}. Pay online or pay the discounted amount directly at the agency.`,
        originalPrice: 100_000,
        discountedPrice: 100_000 - Math.round(100_000 * agency.billDiscountPct / 100),
        discountPct: agency.billDiscountPct,
        payRoute: "BOTH",
        termsJson: JSON.stringify([
          "Discount is applied on your total bill amount at the agency",
          `Predetermined walk-in discount of ${agency.billDiscountPct}% — the same for every visit`,
          "Show the voucher at the counter before the bill is settled",
          "Cannot be combined with other offers or coupons",
        ]),
        expiresAt: new Date(Date.now() + 5 * 365 * 24 * 60 * 60 * 1000),
        status: "ACTIVE",
      },
    });
  }
  // Attach the agency so downstream code can use offer.agency uniformly
  return { agency, anchor: { ...anchor, agency }, billAmountPaise, discountAmount, finalAmount };
}

// POST /api/bookings — create booking (both payment paths)
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await readJson<CreateBookingBody>(req);

    // ── Walk-in bill-discount flow: agencySlug + entered bill amount ──────
    // (offerId + billAmountPaise is the OFFER bill-discount mode, handled after
    // the offer is loaded below.)
    let walkin: Awaited<ReturnType<typeof resolveWalkinContext>> | null = null;
    const agencySlug = typeof body.agencySlug === "string" && body.agencySlug.length > 0 ? body.agencySlug : null;
    const billPaise = typeof body.billAmountPaise === "number" ? body.billAmountPaise : null;
    if (agencySlug) {
      if (billPaise == null) {
        return fail("Provide both the agency and the bill amount for the walk-in discount.", 422);
      }
      if (body.couponCode) return fail("Coupons cannot be combined with the walk-in bill discount.", 422);
      const ctx = await resolveWalkinContext(agencySlug, billPaise);
      if ("error" in ctx && typeof ctx.error === "string") return fail(ctx.error, ctx.status);
      walkin = ctx as Exclude<typeof ctx, { error: string; status: number }>;
    }

    const offer = walkin
      ? walkin.anchor
      : await db.offer.findUnique({ where: { id: body.offerId ?? "" }, include: { agency: true } });
    if (!offer || offer.status !== "ACTIVE" || offer.agency.status !== "APPROVED") {
      return fail("This offer is no longer available.", 404);
    }
    if (!walkin && offer.expiresAt < new Date()) return fail("This offer has expired. Explore other offers on MediSave.", 410);

    // ── Offer bill-discount mode: the offer's predetermined % applied to the
    //    entered bill amount (server-computed, never trusted from the client).
    let offerBill: { origPaise: number; discPaise: number } | null = null;
    if (!walkin && billPaise != null) {
      if (!Number.isInteger(billPaise) || billPaise < 10_000 || billPaise > 50_000_000) {
        return fail("Enter a bill amount between ₹100 and ₹5,00,000.", 422);
      }
      if (![10, 15, 20].includes(offer.discountPct)) {
        return fail("This offer's discount cannot be applied to a bill amount.", 422);
      }
      const discount = Math.round((billPaise * offer.discountPct) / 100);
      offerBill = { origPaise: billPaise, discPaise: billPaise - discount };
    }

    const payRoute = body.payRoute === PAY_ROUTES.PAY_AT_AGENCY ? PAY_ROUTES.PAY_AT_AGENCY : PAY_ROUTES.ONLINE;
    if (!walkin && offer.payRoute !== "BOTH" && offer.payRoute !== payRoute) {
      return fail(`This offer only supports ${offer.payRoute === "ONLINE" ? "online payment" : "pay at agency"}.`, 422);
    }

    const customerName = (body.customerName ?? user.name ?? "").trim();
    const customerPhone = (body.customerPhone ?? user.phone ?? "").trim();
    const customerEmail = (body.customerEmail ?? user.email ?? "").trim().toLowerCase();
    if (customerName.length < 2) return fail("Please enter the name for this booking.", 422);
    if (!isValidIndianPhone(customerPhone)) return fail("Please enter a valid 10-digit Indian mobile number.", 422);
    if (!isValidEmail(customerEmail)) return fail("Please enter a valid email address.", 422);

    // Daily redemption cap check (bookings created today against this offer)
    if (!walkin && offer.dailyCap) {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const todayCount = await db.booking.count({
        where: { offerId: offer.id, createdAt: { gte: startOfDay }, status: { notIn: ["EXPIRED", "CANCELLED"] } },
      });
      if (todayCount >= offer.dailyCap) {
        return fail("Today's booking limit for this offer has been reached. Please try again tomorrow.", 429);
      }
    }

    const settings = await getSettings();
    // Pricing: bill-discount flows use the ENTERED BILL AMOUNT with the
    // predetermined discount (walk-in agency % or offer %); plain offers use
    // listed prices.
    const origPaise = walkin ? walkin.billAmountPaise : offerBill ? offerBill.origPaise : offer.originalPrice;
    const discPaise = walkin ? walkin.finalAmount : offerBill ? offerBill.discPaise : offer.discountedPrice;
    const base = computeBreakdown(origPaise, discPaise, payRoute, settings);
    const { coupon, couponDiscount, error: couponError } = walkin
      ? { coupon: null, couponDiscount: 0, error: null as string | null }
      : await validateCoupon(body.couponCode, base.finalAmount, payRoute);
    if (couponError) return fail(couponError, 422);

    // Coupon reduces the final amount; commission/settlement recompute proportionally
    const finalAmount = base.finalAmount - couponDiscount;
    const breakdown = {
      ...base,
      finalAmount,
      platformFee: base.platformFee,
      tax: base.tax,
      totalCharged: payRoute === "ONLINE" ? finalAmount + base.platformFee + base.tax : (settings.bookingFeePaise ?? 0),
      commissionAmount: payRoute === "ONLINE" ? Math.round((finalAmount * base.commissionPct) / 100) : 0,
    };
    breakdown.settlementAmount = payRoute === "ONLINE" ? breakdown.finalAmount - breakdown.commissionAmount : 0;

    const reference = bookingReference();
    const visitDate = body.visitDate ? new Date(body.visitDate) : null;

    if (payRoute === PAY_ROUTES.PAY_AT_AGENCY) {
      // ── Option B: reservation only. MediSave does NOT collect the agency payment. ──
      const booking = await db.booking.create({
        data: {
          reference,
          customerId: user.id,
          agencyId: offer.agency.id,
          offerId: offer.id,
          payRoute,
          status: BOOKING_STATUS.RESERVED,
          paymentStatus: PAYMENT_STATUS.PAY_AT_AGENCY,
          customerName, customerPhone, customerEmail,
          visitDate,
          originalPrice: origPaise,
          discountAmount: origPaise - finalAmount,
          finalAmount,
          couponCode: coupon?.code ?? null,
          commissionPct: 0,
          commissionAmount: 0,
          settlementAmount: 0,
          totalCharged: 0,
        },
      });
      const voucher = await db.voucher.create({
        data: {
          bookingId: booking.id,
          code: voucherCode(),
          qrPayload: `MEDISAVE|${reference}|${offer.agency.slug}`,
          expiresAt: walkin ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : offer.expiresAt,
        },
      });
      if (coupon) await db.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } });
      await notifyNewBooking({
        reference: booking.reference, agencyId: offer.agency.id,
        customerName, customerEmail, customerPhone, payRoute,
        finalAmount, totalCharged: 0,
        agency: { name: offer.agency.name },
        offer: { title: offer.title, expiresAt: offer.expiresAt },
      });
      return ok({
        booking: { ...booking, disclaimer: MEDICAL_DISCLAIMER, payNote: `You will pay ₹${(finalAmount / 100).toLocaleString("en-IN")} directly to ${offer.agency.name} when you visit. MediSave does not collect this payment.` },
        voucher,
        breakdown,
      }, 201);
    }

    // ── Option A: pay through MediSave (gateway intent) ──
    const booking = await db.booking.create({
      data: {
        reference,
        customerId: user.id,
        agencyId: offer.agency.id,
        offerId: offer.id,
        payRoute,
        status: BOOKING_STATUS.PENDING_PAYMENT,
        paymentStatus: PAYMENT_STATUS.PENDING,
        customerName, customerPhone, customerEmail,
        visitDate,
        originalPrice: origPaise,
        discountAmount: origPaise - finalAmount,
        finalAmount,
        platformFee: breakdown.platformFee,
        tax: breakdown.tax,
        totalCharged: breakdown.totalCharged,
        couponCode: coupon?.code ?? null,
        commissionPct: breakdown.commissionPct,
        commissionAmount: breakdown.commissionAmount,
        settlementAmount: breakdown.settlementAmount,
      },
    });
    const payment = await db.payment.create({
      data: {
        bookingId: booking.id,
        gateway: settings.gatewayProvider,
        gatewayOrderId: gatewayOrderId(),
        amount: breakdown.totalCharged,
        status: "CREATED",
      },
    });
    return ok({
      booking,
      payment: { id: payment.id, gatewayOrderId: payment.gatewayOrderId, amount: payment.amount, gateway: payment.gateway },
      breakdown,
      gatewayMode: settings.gatewayMode,
    }, 201);
  } catch (err) {
    return handleError(err);
  }
}

// GET /api/bookings — current customer's bookings (tab filter)
export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const tab = url.searchParams.get("tab") ?? "ALL";
    const now = new Date();

    let statusIn: string[] | undefined;
    if (tab === "ACTIVE_VOUCHERS") statusIn = ["CONFIRMED", "RESERVED"];
    else if (tab === "UPCOMING") statusIn = ["CONFIRMED", "RESERVED"];
    else if (tab === "COMPLETED") statusIn = ["COMPLETED", "REDEEMED"];
    else if (tab === "CANCELLED") statusIn = ["CANCELLED", "EXPIRED", "NO_SHOW"];

    const bookings = await db.booking.findMany({
      where: { customerId: user.id, ...(statusIn ? { status: { in: statusIn } } : {}) },
      include: {
        agency: { include: { category: true, city: true, locality: true } },
        offer: { select: { title: true, expiresAt: true, payRoute: true } },
        voucher: true,
        review: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return ok({
      bookings: bookings.map((b) => ({
        id: b.id,
        reference: b.reference,
        status: b.status,
        payRoute: b.payRoute,
        paymentStatus: b.paymentStatus,
        agency: publicAgency(b.agency),
        offer: b.offer,
        voucher: b.voucher ? { code: b.voucher.code, status: b.voucher.status, expiresAt: b.voucher.expiresAt } : null,
        originalPrice: b.originalPrice,
        finalAmount: b.finalAmount,
        totalCharged: b.totalCharged,
        hasReview: !!b.review,
        createdAt: b.createdAt,
        redeemedAt: b.redeemedAt,
        cancelledAt: b.cancelledAt,
      })),
    });
  } catch (err) {
    return handleError(err);
  }
}
