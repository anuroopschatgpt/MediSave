import { db } from "@/lib/db";
import { requireAgency } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";
import { parseJsonObject } from "@/lib/serialize";

// GET /api/partner/bookings — agency's own bookings only (strict scoping)
export async function GET(req: Request) {
  try {
    const { agencyId } = await requireAgency();
    const url = new URL(req.url);
    const tab = url.searchParams.get("tab") ?? "ALL";
    const q = url.searchParams.get("q")?.trim() ?? "";

    let statusIn: string[] | undefined;
    if (tab === "TO_REDEEM") statusIn = ["CONFIRMED", "RESERVED"];
    else if (tab === "REDEEMED") statusIn = ["REDEEMED"];
    else if (tab === "COMPLETED") statusIn = ["COMPLETED"];
    else if (tab === "CLOSED") statusIn = ["CANCELLED", "NO_SHOW", "EXPIRED", "PENDING_PAYMENT"];

    const bookings = await db.booking.findMany({
      where: {
        agencyId,
        ...(statusIn ? { status: { in: statusIn } } : {}),
        ...(q
          ? {
              OR: [
                { reference: { contains: q } },
                { customerName: { contains: q } },
                { customerPhone: { contains: q } },
                { voucher: { code: { contains: q.toUpperCase() } } },
              ],
            }
          : {}),
      },
      include: {
        voucher: true,
        offer: { select: { title: true, expiresAt: true } },
        redemptions: { take: 1, orderBy: { redeemedAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    return ok({
      bookings: bookings.map((b) => ({
        id: b.id,
        reference: b.reference,
        status: b.status,
        payRoute: b.payRoute,
        paymentStatus: b.paymentStatus,
        customerName: b.customerName,
        customerPhone: b.customerPhone,
        offerTitle: b.offer.title,
        finalAmount: b.finalAmount,
        settlementAmount: b.settlementAmount,
        voucher: b.voucher ? { code: b.voucher.code, status: b.voucher.status, expiresAt: b.voucher.expiresAt } : null,
        redeemedAt: b.redeemedAt,
        createdAt: b.createdAt,
        cancellableByPolicy: b.status,
      })),
    });
  } catch (err) {
    return handleError(err);
  }
}
