import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/api";
import { parseJsonArray } from "@/lib/serialize";
import { getSettings } from "@/lib/settings";
import { computeBreakdown } from "@/lib/pricing";

// GET /api/bookings/[reference] — booking detail; customers see only their own,
// agencies only their own, admins all (role-scoped authorization).
export async function GET(_req: Request, ctx: { params: Promise<{ reference: string }> }) {
  try {
    const { reference } = await ctx.params;
    const user = await getSessionUser();
    if (!user) return fail("Please sign in to view this booking.", 401);

    const booking = await db.booking.findUnique({
      where: { reference },
      include: {
        agency: { include: { category: true, city: true, locality: true } },
        offer: true,
        voucher: true,
        payment: true,
        review: { select: { id: true, rating: true } },
      },
    });
    if (!booking) return fail("Booking not found.", 404);

    const isOwner = booking.customerId === user.id;
    const isAgencyOwner = user.role === "AGENCY" && user.agencyId === booking.agencyId;
    const isAdmin = user.role === "ADMIN";
    if (!isOwner && !isAgencyOwner && !isAdmin) return fail("You do not have access to this booking.", 403);

    const settings = await getSettings();
    const breakdown = computeBreakdown(booking.originalPrice, booking.originalPrice - booking.discountAmount, booking.payRoute as "ONLINE" | "PAY_AT_AGENCY", settings);

    return ok({
      booking: {
        id: booking.id,
        reference: booking.reference,
        status: booking.status,
        payRoute: booking.payRoute,
        paymentStatus: booking.paymentStatus,
        customerName: booking.customerName,
        customerPhone: isOwner || isAdmin ? booking.customerPhone : "***",
        customerEmail: isOwner || isAdmin ? booking.customerEmail : "***",
        visitDate: booking.visitDate,
        originalPrice: booking.originalPrice,
        discountAmount: booking.discountAmount,
        finalAmount: booking.finalAmount,
        platformFee: booking.platformFee,
        tax: booking.tax,
        totalCharged: booking.totalCharged,
        couponCode: booking.couponCode,
        createdAt: booking.createdAt,
        redeemedAt: booking.redeemedAt,
        completedAt: booking.completedAt,
        cancelledAt: booking.cancelledAt,
        cancelReason: booking.cancelReason,
        // Cancellation policy
        cancellable: ["CONFIRMED", "RESERVED"].includes(booking.status) && booking.voucher?.status === "ACTIVE",
        cancellationWindowHours: settings.cancellationWindowHours,
        refundEligible: booking.payRoute === "ONLINE" && booking.paymentStatus === "PAID_ONLINE",
      },
      agency: {
        id: booking.agency.id,
        slug: booking.agency.slug,
        name: booking.agency.name,
        addressLine1: booking.agency.addressLine1,
        landmark: booking.agency.landmark,
        pincode: booking.agency.pincode,
        phone: booking.agency.phone,
        city: booking.agency.city?.name,
        locality: booking.agency.locality?.name,
        hours: parseJsonArray(booking.agency.hoursJson).length ? null : booking.agency.hoursJson,
      },
      offer: {
        id: booking.offer.id,
        title: booking.offer.title,
        expiresAt: booking.offer.expiresAt,
        inclusions: parseJsonArray(booking.offer.inclusionsJson),
        exclusions: parseJsonArray(booking.offer.exclusionsJson),
        terms: parseJsonArray(booking.offer.termsJson),
      },
      voucher: booking.voucher
        ? { code: booking.voucher.code, status: booking.voucher.status, expiresAt: booking.voucher.expiresAt, redeemedAt: booking.voucher.redeemedAt }
        : null,
      payment: booking.payment
        ? {
            gateway: booking.payment.gateway,
            amount: booking.payment.amount,
            status: booking.payment.status,
            method: booking.payment.method,
            refundAmount: booking.payment.refundAmount,
            refundStatus: booking.payment.status === "REFUNDED" ? "COMPLETED" : booking.payment.status === "REFUND_INITIATED" ? "INITIATED" : null,
            completedAt: booking.payment.completedAt,
          }
        : null,
      review: booking.review,
      viewer: { isOwner, isAgencyOwner, isAdmin },
    });
  } catch (err) {
    return handleError(err);
  }
}
