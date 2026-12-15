import { db } from "@/lib/db";
import { requireAgency } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";

// GET /api/partner/reviews — reviews for the agency's own bookings only
export async function GET() {
  try {
    const { agencyId } = await requireAgency();
    const reviews = await db.review.findMany({
      where: { agencyId, status: "PUBLISHED" },
      include: { customer: { select: { name: true } }, booking: { select: { reference: true } } },
      orderBy: { createdAt: "desc" },
      take: 60,
    });
    const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
    const buckets = [5, 4, 3, 2, 1].map((n) => ({ rating: n, count: reviews.filter((r) => r.rating === n).length }));
    return ok({
      reviews: reviews.map((r) => ({
        id: r.id, rating: r.rating, title: r.title, comment: r.comment,
        customerName: r.customer?.name ?? "MediSave customer",
        bookingRef: r.booking.reference, createdAt: r.createdAt,
      })),
      summary: { avg: Math.round(avg * 10) / 10, total: reviews.length, buckets },
    });
  } catch (err) {
    return handleError(err);
  }
}
