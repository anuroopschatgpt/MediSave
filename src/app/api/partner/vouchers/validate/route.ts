import { db } from "@/lib/db";
import { requireAgency } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { VOUCHER_STATUS, BOOKING_STATUS } from "@/lib/constants";

// POST /api/partner/vouchers/validate — look up a voucher by code / booking ref (agency-scoped)
export async function POST(req: Request) {
  try {
    const { agencyId } = await requireAgency();
    const body = await readJson<{ code?: string }>(req);
    const raw = (body.code ?? "").trim().toUpperCase();
    if (raw.length < 6) return fail("Enter a voucher code or booking reference.", 422);

    const isVoucherCode = raw.startsWith("MS-") && !raw.startsWith("MSB-");
    const voucher = await db.voucher.findFirst({
      where: isVoucherCode ? { code: raw } : { booking: { reference: raw } },
      include: {
        booking: { include: { offer: { select: { title: true, expiresAt: true } } } },
      },
    });

    if (!voucher) return fail("No voucher found for that code or booking reference. Check with the customer.", 404);

    // Agency isolation: partners can only validate their own vouchers
    if (voucher.booking.agencyId !== agencyId) {
      return fail("This voucher does not belong to your agency. Ask the customer to check the voucher details.", 403);
    }

    const b = voucher.booking;
    const expired = voucher.expiresAt < new Date();
    let state = "VALID";
    let message = "Voucher is valid. Confirm with the customer and mark it redeemed.";
    if (voucher.status === VOUCHER_STATUS.REDEEMED) { state = "REDEEMED"; message = `Already redeemed on ${voucher.redeemedAt?.toLocaleDateString("en-IN")}.`; }
    else if (voucher.status === VOUCHER_STATUS.CANCELLED) { state = "CANCELLED"; message = "This booking was cancelled."; }
    else if (expired || voucher.status === VOUCHER_STATUS.EXPIRED) { state = "EXPIRED"; message = "This voucher has expired."; }
    else if (b.status === BOOKING_STATUS.PENDING_PAYMENT) { state = "PENDING_PAYMENT"; message = "Payment is not completed yet."; }

    return ok({
      state,
      message,
      booking: {
        id: b.id,
        reference: b.reference,
        status: b.status,
        payRoute: b.payRoute,
        paymentStatus: b.paymentStatus,
        customerName: b.customerName,
        customerPhone: b.customerPhone,
        offerTitle: b.offer.title,
        finalAmount: b.finalAmount,
        totalCharged: b.totalCharged,
      },
      voucher: { code: voucher.code, status: voucher.status, expiresAt: voucher.expiresAt },
      canRedeem: state === "VALID" && ["CONFIRMED", "RESERVED"].includes(b.status),
    });
  } catch (err) {
    return handleError(err);
  }
}
