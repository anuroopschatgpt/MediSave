import { db } from "@/lib/db";
import { requireAgency } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";

// GET /api/partner/payouts — settlement ledger
export async function GET() {
  try {
    const { agencyId } = await requireAgency();
    const payouts = await db.payout.findMany({
      where: { agencyId },
      include: { bookings: { select: { reference: true, settlementAmount: true, status: true } } },
      orderBy: { createdAt: "desc" },
    });
    const onlinePaid = await db.booking.findMany({
      where: { agencyId, payRoute: "ONLINE", paymentStatus: "PAID_ONLINE" },
      include: { payout: { select: { id: true } } },
    });
    const inPayout = new Set(payouts.flatMap((p) => p.bookings.map((b) => b.reference)));
    const ledger = onlinePaid
      .filter((b) => ["REDEEMED", "COMPLETED"].includes(b.status) && !inPayout.has(b.reference))
      .map((b) => ({ reference: b.reference, settlementAmount: b.settlementAmount, status: b.status, redeemedAt: b.redeemedAt, createdAt: b.createdAt }));

    return ok({
      payouts: payouts.map((p) => ({ ...p, bookingCount: p.bookings.length })),
      ledger,
      pendingBalance: ledger.reduce((s, b) => s + b.settlementAmount, 0),
      lifetimePaid: payouts.filter((p) => p.status === "PAID").reduce((s, p) => s + p.netAmount, 0),
    });
  } catch (err) {
    return handleError(err);
  }
}
