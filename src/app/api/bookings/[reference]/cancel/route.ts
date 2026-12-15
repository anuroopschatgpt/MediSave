import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { getSettings } from "@/lib/settings";
import { BOOKING_STATUS, PAYMENT_STATUS, VOUCHER_STATUS } from "@/lib/constants";
import { notifyBookingCancelled, notifyRefund } from "@/lib/automations";
import { refundId } from "@/lib/ids";

// POST /api/bookings/[reference]/cancel — customer cancels per policy
export async function POST(req: Request, ctx: { params: Promise<{ reference: string }> }) {
  try {
    const user = await requireUser();
    const { reference } = await ctx.params;
    const body = await readJson<{ reason?: string }>(req).catch(() => ({ reason: undefined }));

    const booking = await db.booking.findUnique({
      where: { reference },
      include: { offer: true, voucher: true, payment: true, agency: true },
    });
    if (!booking) return fail("Booking not found.", 404);
    if (booking.customerId !== user.id) return fail("You can only cancel your own bookings.", 403);
    if (!["CONFIRMED", "RESERVED"].includes(booking.status)) {
      return fail(`This booking cannot be cancelled (status: ${booking.status.toLowerCase().replace("_", " ")}).`, 409);
    }
    if (booking.voucher?.status === VOUCHER_STATUS.REDEEMED) return fail("This voucher has already been redeemed.", 409);

    const settings = await getSettings();
    const windowMs = settings.cancellationWindowHours * 60 * 60 * 1000;
    if (booking.voucher && booking.voucher.expiresAt.getTime() - Date.now() < windowMs) {
      return fail(
        `Cancellations are allowed up to ${settings.cancellationWindowHours} hours before voucher expiry. This voucher expires too soon to self-cancel — contact support for help.`,
        409
      );
    }

    const now = new Date();
    const isOnline = booking.payRoute === "ONLINE" && booking.paymentStatus === PAYMENT_STATUS.PAID_ONLINE;

    await db.$transaction([
      db.booking.update({
        where: { id: booking.id },
        data: {
          status: BOOKING_STATUS.CANCELLED,
          paymentStatus: isOnline ? PAYMENT_STATUS.REFUND_INITIATED : booking.paymentStatus,
          cancelReason: body.reason ?? "Cancelled by customer",
          cancelledAt: now,
        },
      }),
      ...(booking.voucher ? [db.voucher.update({ where: { id: booking.voucher.id }, data: { status: VOUCHER_STATUS.CANCELLED } })] : []),
      ...(isOnline && booking.payment
        ? [
            db.payment.update({
              where: { id: booking.payment.id },
              data: {
                status: "REFUND_INITIATED",
                refundAmount: booking.payment.amount,
                refundId: refundId(),
                refundReason: body.reason ?? "Cancelled by customer",
              },
            }),
          ]
        : []),
    ]);

    const bookingLike = {
      reference: booking.reference,
      customerName: booking.customerName,
      customerEmail: booking.customerEmail,
      customerPhone: booking.customerPhone,
      payRoute: booking.payRoute,
      finalAmount: booking.finalAmount,
      totalCharged: booking.totalCharged,
      agencyId: booking.agencyId,
      agency: { name: booking.agency.name },
      offer: { title: booking.offer.title, expiresAt: booking.offer.expiresAt },
    };

    await notifyBookingCancelled(bookingLike, booking.customerId, body.reason);
    if (isOnline) {
      await notifyRefund(bookingLike, booking.customerId, booking.totalCharged, "INITIATED", booking.payment?.refundId ?? "—");
    }

    return ok({
      success: true,
      message: isOnline
        ? `Booking cancelled. A refund of ₹${(booking.totalCharged / 100).toLocaleString("en-IN")} has been initiated and will reflect in 5–7 business days.`
        : "Reservation cancelled. No payment was collected by MediSave.",
    });
  } catch (err) {
    return handleError(err);
  }
}
