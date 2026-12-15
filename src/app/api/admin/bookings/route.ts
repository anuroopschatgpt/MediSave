import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";
import { ROLES } from "@/lib/constants";

// GET /api/admin/bookings?q=&status=&payRoute=
export async function GET(req: Request) {
  try {
    await requireRole(ROLES.ADMIN);
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    const status = url.searchParams.get("status");
    const payRoute = url.searchParams.get("payRoute");

    const bookings = await db.booking.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(payRoute ? { payRoute } : {}),
        ...(q
          ? {
              OR: [
                { reference: { contains: q } },
                { customerName: { contains: q } },
                { customerPhone: { contains: q } },
                { customerEmail: { contains: q } },
              ],
            }
          : {}),
      },
      include: {
        agency: { select: { name: true, slug: true } },
        offer: { select: { title: true } },
        voucher: { select: { code: true, status: true } },
        payment: { select: { status: true, refundAmount: true, gateway: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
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
        customerEmail: b.customerEmail,
        agencyName: b.agency.name,
        offerTitle: b.offer.title,
        finalAmount: b.finalAmount,
        totalCharged: b.totalCharged,
        settlementAmount: b.settlementAmount,
        voucherCode: b.voucher?.code,
        voucherStatus: b.voucher?.status,
        payment: b.payment,
        createdAt: b.createdAt,
      })),
    });
  } catch (err) {
    return handleError(err);
  }
}
