import { db } from "@/lib/db";
import { requireAgency } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/api";

// GET /api/partner/reports?type=bookings|payouts — CSV download
export async function GET(req: Request) {
  try {
    const { agencyId } = await requireAgency();
    const url = new URL(req.url);
    const type = url.searchParams.get("type") ?? "bookings";

    if (type === "payouts") {
      const payouts = await db.payout.findMany({ where: { agencyId }, include: { bookings: { select: { reference: true } } }, orderBy: { createdAt: "desc" } });
      const rows = [
        "reference,status,gross_paise,commission_paise,net_paise,scheduled_date,paid_at,bookings",
        ...payouts.map((p) => [p.reference, p.status, p.grossAmount, p.commissionAmount, p.netAmount, p.scheduledDate?.toISOString() ?? "", p.paidAt?.toISOString() ?? "", p.bookings.map((b) => b.reference).join(" | ")].join(",")),
      ];
      return new Response(rows.join("\n"), {
        headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="medisave-payouts.csv"` },
      });
    }

    const bookings = await db.booking.findMany({
      where: { agencyId },
      include: { offer: { select: { title: true } }, voucher: { select: { code: true, status: true } } },
      orderBy: { createdAt: "desc" },
    });
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      "reference,created_at,status,payment_route,payment_status,customer_name,offer,final_paise,charged_paise,settlement_paise,voucher_code,voucher_status",
      ...bookings.map((b) =>
        [b.reference, b.createdAt.toISOString(), b.status, b.payRoute, b.paymentStatus, b.customerName, b.offer.title, b.finalAmount, b.totalCharged, b.settlementAmount, b.voucher?.code ?? "", b.voucher?.status ?? ""].map(esc).join(",")
      ),
    ];
    return new Response(rows.join("\n"), {
      headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="medisave-bookings.csv"` },
    });
  } catch (err) {
    return handleError(err);
  }
}
