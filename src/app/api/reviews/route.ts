import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { BOOKING_STATUS, VOUCHER_STATUS } from "@/lib/constants";

// POST /api/reviews — review only after a completed/verified redemption (product rule)
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await readJson<{ bookingRef?: string; rating?: number; title?: string; comment?: string }>(req);

    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail("Please select a rating between 1 and 5.", 422);

    const booking = await db.booking.findUnique({ where: { reference: body.bookingRef ?? "" } });
    if (!booking) return fail("Booking not found.", 404);
    if (booking.customerId !== user.id) return fail("You can only review your own bookings.", 403);
    if (![BOOKING_STATUS.REDEEMED, BOOKING_STATUS.COMPLETED].includes(booking.status as any)) {
      return fail("Reviews can be added only after your voucher has been redeemed at the agency.", 409);
    }

    const existing = await db.review.findUnique({ where: { bookingId: booking.id } });
    if (existing) return fail("You have already reviewed this booking.", 409);

    const review = await db.review.create({
      data: {
        bookingId: booking.id,
        agencyId: booking.agencyId,
        customerId: user.id,
        rating,
        title: (body.title ?? "").trim().slice(0, 120) || null,
        comment: (body.comment ?? "").trim().slice(0, 1000) || null,
      },
    });

    // Recompute agency rating
    const agg = await db.review.aggregate({
      where: { agencyId: booking.agencyId, status: "PUBLISHED" },
      _avg: { rating: true },
      _count: { rating: true },
    });
    await db.agency.update({
      where: { id: booking.agencyId },
      data: { ratingAvg: Math.round((agg._avg.rating ?? 0) * 10) / 10, ratingCount: agg._count.rating },
    });

    return ok({ review }, 201);
  } catch (err) {
    return handleError(err);
  }
}
