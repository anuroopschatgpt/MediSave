import { db } from "@/lib/db";
import { requireAgency } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";
import { parseJsonObject } from "@/lib/serialize";

// GET /api/partner/overview — dashboard metrics + onboarding checklist
export async function GET() {
  try {
    const { agencyId } = await requireAgency();
    const agency = await db.agency.findUnique({
      where: { id: agencyId },
      include: {
        offers: true,
        documents: true,
        city: true,
        locality: true,
        category: true,
      },
    });
    if (!agency) return handleError(new Error("Agency missing"));

    const [bookings, payouts] = await Promise.all([
      db.booking.findMany({
        where: { agencyId },
        include: { voucher: true, offer: { select: { title: true } } },
        orderBy: { createdAt: "desc" },
      }),
      db.payout.findMany({ where: { agencyId }, include: { bookings: { select: { id: true } } }, orderBy: { createdAt: "desc" } }),
    ]);

    const confirmed = bookings.filter((b) => ["CONFIRMED", "RESERVED"].includes(b.status));
    const redeemed = bookings.filter((b) => ["REDEEMED", "COMPLETED"].includes(b.status));
    const onlinePaid = bookings.filter((b) => b.payRoute === "ONLINE" && ["PAID_ONLINE"].includes(b.paymentStatus));
    const cancelled = bookings.filter((b) => ["CANCELLED", "NO_SHOW", "EXPIRED"].includes(b.status));

    const onlineRevenue = onlinePaid.reduce((s, b) => s + b.totalCharged, 0);
    const settlementInPayouts = new Set(payouts.flatMap((p) => p.bookings.map((b) => b.id)));
    const pendingPayout = onlinePaid
      .filter((b) => ["REDEEMED", "COMPLETED"].includes(b.status) && !settlementInPayouts.has(b.id))
      .reduce((s, b) => s + b.settlementAmount, 0);
    const paidPayouts = payouts.filter((p) => p.status === "PAID").reduce((s, p) => s + p.netAmount, 0);

    const redemptionRate = bookings.length > 0 ? Math.round(((redeemed.length + cancelled.length ? redeemed.length : redeemed.length) / Math.max(bookings.length - cancelled.length, 1)) * 100) : 0;

    // Onboarding checklist
    const profile = parseJsonObject<any>(agency.bankJson);
    const checklist = [
      { key: "profile", label: "Complete agency profile", done: !!(agency.about && agency.phone && agency.pincode && agency.hoursJson) },
      { key: "category", label: "Select category & location", done: !!(agency.categoryId && agency.cityId) },
      { key: "bank", label: "Add payout / bank details", done: !!(profile?.accountNumber && profile?.ifsc) },
      { key: "documents", label: "Upload verification documents", done: agency.documents.length > 0 },
      { key: "approval", label: "Get approved by MediSave", done: agency.status === "APPROVED" },
      { key: "offers", label: "Publish your first offer", done: agency.offers.some((o) => o.status === "ACTIVE") },
    ];

    return ok({
      agency: {
        id: agency.id, name: agency.name, slug: agency.slug, status: agency.status,
        statusReason: agency.statusReason, verified: agency.verified, logoText: agency.logoText,
        coverTheme: agency.coverTheme, viewCount: agency.viewCount, ratingAvg: agency.ratingAvg, ratingCount: agency.ratingCount,
        categoryName: agency.category?.name, cityName: agency.city?.name, localityName: agency.locality?.name,
      },
      metrics: {
        views: agency.viewCount,
        totalBookings: bookings.length,
        activeBookings: confirmed.length,
        redemptions: redeemed.length,
        redemptionRate,
        cancellations: cancelled.length,
        onlineRevenue,
        pendingPayout,
        paidPayouts,
        activeOffers: agency.offers.filter((o) => o.status === "ACTIVE" && o.expiresAt > new Date()).length,
      },
      checklist,
      recentBookings: bookings.slice(0, 8).map((b) => ({
        reference: b.reference, status: b.status, payRoute: b.payRoute, paymentStatus: b.paymentStatus,
        customerName: b.customerName, offerTitle: b.offer.title, finalAmount: b.finalAmount, createdAt: b.createdAt,
      })),
    });
  } catch (err) {
    return handleError(err);
  }
}
