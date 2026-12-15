import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { getSettings } from "@/lib/settings";
import { BOOKING_STATUS, PAYMENT_STATUS, MEDICAL_DISCLAIMER, WALKIN_OFFER_TITLE, WALKIN_VOUCHER_DAYS } from "@/lib/constants";
import { gatewayPaymentId } from "@/lib/ids";
import { notifyNewBooking } from "@/lib/automations";
import { timingSafeEqual, hmac } from "@/lib/crypto";

// POST /api/payments/pay — completes the online payment path.
// SANDBOX mode: simulates the gateway callback (demo). LIVE mode: requires a real
// gateway integration (Razorpay / FlexiFunnels payment element) with webhook verification.
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await readJson<{ bookingId?: string; method?: string; gatewayPaymentId?: string; signature?: string }>(req);

    const booking = await db.booking.findUnique({
      where: { id: body.bookingId ?? "" },
      include: { offer: true, agency: true, payment: true },
    });
    if (!booking) return fail("Booking not found.", 404);
    if (booking.customerId !== user.id) return fail("You can only pay for your own bookings.", 403);
    if (booking.status !== BOOKING_STATUS.PENDING_PAYMENT) {
      return fail("This booking is not awaiting payment.", 409);
    }

    const settings = await getSettings();
    const now = new Date();

    if (settings.gatewayMode !== "SANDBOX") {
      // LIVE mode — verify gateway signature before confirming (adapter point).
      if (!body.gatewayPaymentId || !body.signature) {
        return fail("Live gateway confirmation requires the gateway callback payload. Configure the payment gateway keys before switching to LIVE mode.", 501);
      }
      const secret = process.env.PAYMENT_GATEWAY_KEY_SECRET ?? "replace-me";
      const expected = hmac(`${booking.payment?.gatewayOrderId}|${body.gatewayPaymentId}`, secret);
      if (!timingSafeEqual(expected, body.signature)) return fail("Payment signature verification failed.", 400);
    }

    const payId = settings.gatewayMode === "SANDBOX" ? gatewayPaymentId() : body.gatewayPaymentId!;

    await db.$transaction([
      db.booking.update({
        where: { id: booking.id },
        data: { status: BOOKING_STATUS.CONFIRMED, paymentStatus: PAYMENT_STATUS.PAID_ONLINE },
      }),
      db.payment.update({
        where: { id: booking.payment!.id },
        data: { status: "SUCCESS", gatewayPaymentId: payId, method: body.method ?? "UPI", completedAt: now },
      }),
    ]);
    // Walk-in discount vouchers follow the reservation path's 30-day validity
    // (the anchor offer's own expiry only governs offer availability, not vouchers).
    const isWalkin = booking.offer.title === WALKIN_OFFER_TITLE;
    const voucherExpiry = isWalkin
      ? new Date(now.getTime() + WALKIN_VOUCHER_DAYS * 86400000)
      : booking.offer.expiresAt < now
        ? new Date(now.getTime() + 7 * 86400000)
        : booking.offer.expiresAt;
    const voucher = await db.voucher.create({
      data: {
        bookingId: booking.id,
        code: `MS-${randomBlock()}-${randomBlock()}`,
        qrPayload: `MEDISAVE|${booking.reference}|${booking.agency.slug}`,
        expiresAt: voucherExpiry,
      },
    });

    await notifyNewBooking({
      reference: booking.reference,
      agencyId: booking.agencyId,
      customerName: booking.customerName,
      customerEmail: booking.customerEmail,
      customerPhone: booking.customerPhone,
      payRoute: "ONLINE",
      finalAmount: booking.finalAmount,
      totalCharged: booking.totalCharged,
      agency: { name: booking.agency.name },
      offer: { title: booking.offer.title, expiresAt: booking.offer.expiresAt },
    });

    return ok({
      success: true,
      status: "CONFIRMED",
      voucher,
      disclaimer: MEDICAL_DISCLAIMER,
      message: "Payment successful. Your voucher is ready.",
    });
  } catch (err) {
    return handleError(err);
  }
}

function randomBlock(): string {
  const chars = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}
