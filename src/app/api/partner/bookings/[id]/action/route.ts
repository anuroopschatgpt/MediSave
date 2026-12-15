import { db } from "@/lib/db";
import { requireAgency } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { VOUCHER_STATUS, BOOKING_STATUS } from "@/lib/constants";
import { notifyVoucherRedeemed } from "@/lib/automations";

// POST /api/partner/bookings/[id]/action — redeem / complete / no-show (requires confirmation client-side)
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { agencyId, user } = await requireAgency();
    const { id } = await ctx.params;
    const body = await readJson<{ action?: string; method?: string; note?: string }>(req);

    const booking = await db.booking.findUnique({ where: { id }, include: { voucher: true, offer: true, agency: true } });
    if (!booking || booking.agencyId !== agencyId) return fail("Booking not found.", 404);

    const method = ["CODE", "QR", "BOOKING_REF"].includes(body.method ?? "") ? body.method! : "CODE";

    if (body.action === "REDEEM") {
      if (!booking.voucher) return fail("No voucher exists for this booking.", 409);
      if (booking.voucher.status !== VOUCHER_STATUS.ACTIVE) return fail(`Voucher is ${booking.voucher.status.toLowerCase()}.`, 409);
      if (booking.voucher.expiresAt < new Date()) {
        await db.voucher.update({ where: { id: booking.voucher.id }, data: { status: VOUCHER_STATUS.EXPIRED } });
        return fail("This voucher has expired and cannot be redeemed.", 409);
      }
      if (!["CONFIRMED", "RESERVED"].includes(booking.status)) return fail("This booking cannot be redeemed in its current state.", 409);

      // Daily redemption cap enforcement
      if (booking.offer.dailyCap) {
        const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
        const todayRedemptions = await db.voucherRedemption.count({
          where: { booking: { offerId: booking.offerId }, redeemedAt: { gte: startOfDay } },
        });
        if (todayRedemptions >= booking.offer.dailyCap) {
          return fail(`This offer's daily redemption cap (${booking.offer.dailyCap}) has been reached today.`, 429);
        }
      }

      const now = new Date();
      await db.$transaction([
        db.voucher.update({ where: { id: booking.voucher.id }, data: { status: VOUCHER_STATUS.REDEEMED, redeemedAt: now } }),
        db.booking.update({ where: { id: booking.id }, data: { status: BOOKING_STATUS.REDEEMED, redeemedAt: now } }),
        db.voucherRedemption.create({
          data: {
            voucherId: booking.voucher.id,
            bookingId: booking.id,
            agencyId,
            verifiedBy: user.id,
            method,
            note: body.note ?? null,
          },
        }),
      ]);

      await notifyVoucherRedeemed(
        {
          reference: booking.reference,
          customerName: booking.customerName, customerEmail: booking.customerEmail, customerPhone: booking.customerPhone,
          payRoute: booking.payRoute, finalAmount: booking.finalAmount, totalCharged: booking.totalCharged,
          agency: { name: booking.agency.name },
          offer: { title: booking.offer.title, expiresAt: booking.offer.expiresAt },
        },
        booking.customerId
      );

      return ok({ success: true, status: BOOKING_STATUS.REDEEMED, message: "Voucher marked redeemed." });
    }

    if (body.action === "COMPLETE") {
      if (booking.status !== BOOKING_STATUS.REDEEMED) return fail("Only redeemed bookings can be marked completed.", 409);
      await db.booking.update({ where: { id: booking.id }, data: { status: BOOKING_STATUS.COMPLETED, completedAt: new Date() } });
      return ok({ success: true, status: BOOKING_STATUS.COMPLETED, message: "Booking marked completed." });
    }

    if (body.action === "NO_SHOW") {
      if (!["CONFIRMED", "RESERVED", "REDEEMED"].includes(booking.status)) return fail("This booking cannot be marked as no-show.", 409);
      await db.$transaction([
        db.booking.update({ where: { id: booking.id }, data: { status: BOOKING_STATUS.NO_SHOW } }),
        ...(booking.voucher && booking.voucher.status === VOUCHER_STATUS.ACTIVE
          ? [db.voucher.update({ where: { id: booking.voucher.id }, data: { status: VOUCHER_STATUS.CANCELLED } })]
          : []),
      ]);
      return ok({ success: true, status: BOOKING_STATUS.NO_SHOW, message: "Booking marked as no-show." });
    }

    return fail("Unknown action.", 422);
  } catch (err) {
    return handleError(err);
  }
}
