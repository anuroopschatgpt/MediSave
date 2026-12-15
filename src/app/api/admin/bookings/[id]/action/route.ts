import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { ROLES, PAYMENT_STATUS, VOUCHER_STATUS } from "@/lib/constants";
import { refundId, voucherCode } from "@/lib/ids";
import { notifyRefund } from "@/lib/automations";

// POST /api/admin/bookings/[id]/action — refunds, re-send vouchers, status fixes
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireRole(ROLES.ADMIN);
    const { id } = await ctx.params;
    const body = await readJson<{ action?: string; amount?: number; reason?: string }>(req);

    const booking = await db.booking.findUnique({ where: { id }, include: { payment: true, voucher: true, offer: true, agency: true } });
    if (!booking) return fail("Booking not found.", 404);

    const audit = (action: string, meta: Record<string, unknown>) =>
      db.auditLog.create({
        data: { actorId: admin.id, actorRole: "ADMIN", actorName: admin.name, action, entityType: "Booking", entityId: id, metaJson: JSON.stringify(meta) },
      });

    const bookingLike = {
      reference: booking.reference, agencyId: booking.agencyId,
      customerName: booking.customerName, customerEmail: booking.customerEmail, customerPhone: booking.customerPhone,
      payRoute: booking.payRoute, finalAmount: booking.finalAmount, totalCharged: booking.totalCharged,
      agency: { name: booking.agency.name }, offer: { title: booking.offer.title, expiresAt: booking.offer.expiresAt },
    };

    if (body.action === "REFUND_INITIATE") {
      if (booking.payRoute !== "ONLINE") return fail("Only online payments are eligible for refunds. Pay-at-agency bookings are cancellations only.", 409);
      if (!["PAID_ONLINE", "REFUND_INITIATED"].includes(booking.paymentStatus)) return fail("This booking has no captured online payment.", 409);
      if (booking.paymentStatus === "REFUNDED") return fail("This booking is already fully refunded.", 409);
      const amount = Math.round((body.amount ?? booking.totalCharged / 100) * 100);
      if (amount <= 0 || amount > booking.totalCharged) return fail("Refund amount must be positive and within the paid amount.", 422);
      if (!body.reason) return fail("A reason is required to issue a refund.", 422);

      const rid = booking.payment?.refundId ?? refundId();
      await db.$transaction([
        db.booking.update({ where: { id }, data: { paymentStatus: PAYMENT_STATUS.REFUND_INITIATED } }),
        db.payment.update({
          where: { id: booking.payment!.id },
          data: { status: "REFUND_INITIATED", refundAmount: amount, refundId: rid, refundReason: body.reason },
        }),
      ]);
      await audit("REFUND_ISSUED", { amount, reason: body.reason, refundId: rid });
      await notifyRefund(bookingLike, booking.customerId, amount, "INITIATED", rid);
      return ok({ success: true, message: `Refund of ₹${(amount / 100).toLocaleString("en-IN")} initiated.` });
    }

    if (body.action === "REFUND_COMPLETE") {
      if (booking.paymentStatus !== PAYMENT_STATUS.REFUND_INITIATED) return fail("No refund in progress for this booking.", 409);
      const amount = booking.payment?.refundAmount ?? 0;
      await db.$transaction([
        db.booking.update({ where: { id }, data: { paymentStatus: PAYMENT_STATUS.REFUNDED } }),
        db.payment.update({ where: { id: booking.payment!.id }, data: { status: "REFUNDED", refundedAt: new Date() } }),
      ]);
      await audit("REFUND_COMPLETED", { amount });
      await notifyRefund(bookingLike, booking.customerId, amount, "COMPLETED", booking.payment?.refundId ?? "—");
      return ok({ success: true, message: "Refund marked complete." });
    }

    if (body.action === "RESEND_VOUCHER") {
      if (!booking.voucher) return fail("This booking has no voucher.", 409);
      if (booking.voucher.status !== VOUCHER_STATUS.ACTIVE) return fail("Only active vouchers can be re-sent.", 409);
      // Re-issue a new secure code (old one invalidated) + log
      const newCode = voucherCode();
      await db.voucher.update({ where: { id: booking.voucher.id }, data: { code: newCode, qrPayload: `MEDISAVE|${booking.reference}|${booking.agency.slug}` } });
      await db.messageLog.create({
        data: {
          channel: "EMAIL", to: booking.customerEmail, template: "voucher_resent",
          subject: `Your MediSave voucher — ${booking.reference}`,
          body: `Your voucher for ${booking.offer.title} at ${booking.agency.name} was re-issued. New code: ${newCode}`,
          status: "SIMULATED",
        },
      });
      await audit("VOUCHER_RESENT", { oldCode: booking.voucher.code, newCode });
      return ok({ success: true, message: `Voucher re-issued with a new secure code and re-sent to ${booking.customerEmail}.` });
    }

    return fail("Unknown action.", 422);
  } catch (err) {
    return handleError(err);
  }
}
