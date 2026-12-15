import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { runDueScheduledAutomations } from "@/lib/automations";

// GET /api/admin/overview — platform dashboard metrics
export async function GET() {
  try {
    await requireRole(ROLES.ADMIN);

    const [bookingAgg, agencyAgg, offerAgg, userCount, payoutAgg, categoryCounts] = await Promise.all([
      db.booking.findMany({
        select: { id: true, status: true, payRoute: true, paymentStatus: true, totalCharged: true, finalAmount: true, commissionAmount: true, createdAt: true, agencyId: true, offerId: true },
      }),
      db.agency.groupBy({ by: ["status"], _count: { status: true } }),
      db.offer.groupBy({ by: ["status"], _count: { status: true } }),
      db.user.count({ where: { role: "CUSTOMER" } }),
      db.payout.findMany({ select: { status: true, netAmount: true } }),
      db.booking.groupBy({ by: ["agencyId"], _count: { agencyId: true } }),
    ]);

    const online = bookingAgg.filter((b) => b.payRoute === "ONLINE");
    const payAtAgency = bookingAgg.filter((b) => b.payRoute === "PAY_AT_AGENCY");
    const paidOnline = online.filter((b) => b.paymentStatus === "PAID_ONLINE");
    const redeemed = bookingAgg.filter((b) => ["REDEEMED", "COMPLETED"].includes(b.status));
    const cancelled = bookingAgg.filter((b) => ["CANCELLED", "NO_SHOW"].includes(b.status));

    const revenue = paidOnline.reduce((s, b) => s + b.totalCharged, 0);
    const commission = paidOnline.reduce((s, b) => s + b.commissionAmount, 0);

    const topAgencyIds = categoryCounts.sort((a, b) => b._count.agencyId - a._count.agencyId).slice(0, 5);
    const topAgencies = await db.agency.findMany({ where: { id: { in: topAgencyIds.map((t) => t.agencyId) } }, select: { id: true, name: true, slug: true } });

    const topOfferIds = await db.booking.groupBy({ by: ["offerId"], _count: { offerId: true }, orderBy: { _count: { offerId: "desc" } }, take: 5 });
    const topOffers = await db.offer.findMany({ where: { id: { in: topOfferIds.map((t) => t.offerId) } }, select: { id: true, title: true, agency: { select: { name: true } } } });

    // Last 14 days bookings for the chart
    const days: Array<{ date: string; count: number; revenue: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
      const next = new Date(d); next.setDate(d.getDate() + 1);
      const dayBookings = bookingAgg.filter((b) => b.createdAt >= d && b.createdAt < next);
      days.push({
        date: d.toISOString().slice(5, 10),
        count: dayBookings.length,
        revenue: dayBookings.filter((b) => b.paymentStatus === "PAID_ONLINE").reduce((s, b) => s + b.totalCharged, 0),
      });
    }

    const status = (list: Array<{ status: string; _count: { status: number } }>) => Object.fromEntries(list.map((s) => [s.status, s._count.status]));

    return ok({
      metrics: {
        revenue,
        commission,
        bookings: bookingAgg.length,
        onlineBookings: online.length,
        payAtAgencyBookings: payAtAgency.length,
        paymentSplit: { online: online.length, payAtAgency: payAtAgency.length },
        redemptions: redeemed.length,
        redemptionRate: bookingAgg.length ? Math.round((redeemed.length / bookingAgg.length) * 100) : 0,
        cancellations: cancelled.length,
        cancellationRate: bookingAgg.length ? Math.round((cancelled.length / bookingAgg.length) * 100) : 0,
        customers: userCount,
      },
      agencies: { byStatus: status(agencyAgg), pending: agencyAgg.find((a) => a.status === "PENDING")?._count.status ?? 0, active: agencyAgg.find((a) => a.status === "APPROVED")?._count.status ?? 0 },
      offers: { byStatus: status(offerAgg) },
      payouts: {
        pending: payoutAgg.filter((p) => ["PENDING", "PROCESSING"].includes(p.status)).reduce((s, p) => s + p.netAmount, 0),
        paid: payoutAgg.filter((p) => p.status === "PAID").reduce((s, p) => s + p.netAmount, 0),
      },
      topAgencies: topAgencyIds.map((t) => ({ ...topAgencies.find((a) => a.id === t.agencyId), bookings: t._count.agencyId })),
      topOffers: topOfferIds.map((t) => ({ ...topOffers.find((o) => o.id === t.offerId), bookings: t._count.offerId })),
      trend: days,
    });
  } catch (err) {
    return handleError(err);
  }
}

// POST /api/admin/overview — trigger scheduled automations from dashboard timer
export async function POST() {
  try {
    await requireRole(ROLES.ADMIN);
    const result = await runDueScheduledAutomations();
    return ok({ success: true, ...result });
  } catch (err) {
    return handleError(err);
  }
}
