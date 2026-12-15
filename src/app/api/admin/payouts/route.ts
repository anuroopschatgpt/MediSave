import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { payoutReference } from "@/lib/ids";
import { getSettings } from "@/lib/settings";
import { runAutomation } from "@/lib/automations";

// GET /api/admin/payouts — all payouts + per-agency eligible ledgers
export async function GET(req: Request) {
  try {
    await requireRole(ROLES.ADMIN);
    const url = new URL(req.url);
    const agencyId = url.searchParams.get("agencyId");

    const payouts = await db.payout.findMany({
      where: agencyId ? { agencyId } : {},
      include: {
        agency: { select: { name: true, slug: true, legalName: true, bankJson: true } },
        bookings: { select: { reference: true, settlementAmount: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const agencies = await db.agency.findMany({ where: { status: "APPROVED" }, select: { id: true, name: true } });

    // Eligible bookings per agency (redeemed/completed online bookings not in any payout)
    const eligible: Record<string, { reference: string; settlementAmount: number; status: string }[]> = {};
    const bookings = await db.booking.findMany({
      where: { payRoute: "ONLINE", paymentStatus: "PAID_ONLINE", status: { in: ["REDEEMED", "COMPLETED"] }, payoutId: null },
      select: { id: true, agencyId: true, reference: true, settlementAmount: true, status: true },
    });
    for (const b of bookings) {
      (eligible[b.agencyId] ||= []).push({ reference: b.reference, settlementAmount: b.settlementAmount, status: b.status });
    }

    return ok({
      payouts: payouts.map((p) => ({ ...p, bookingCount: p.bookings.length, bank: p.agency.bankJson, agency: { name: p.agency.name, slug: p.agency.slug } })),
      agencies,
      eligible,
    });
  } catch (err) {
    return handleError(err);
  }
}

// POST /api/admin/payouts — create a payout grouping eligible bookings for an agency
export async function POST(req: Request) {
  try {
    const admin = await requireRole(ROLES.ADMIN);
    const body = await readJson<{ agencyId?: string }>(req);
    if (!body.agencyId) return fail("Select an agency.", 422);

    const agency = await db.agency.findUnique({ where: { id: body.agencyId } });
    if (!agency) return fail("Agency not found.", 404);

    const bookings = await db.booking.findMany({
      where: { agencyId: body.agencyId, payRoute: "ONLINE", paymentStatus: "PAID_ONLINE", status: { in: ["REDEEMED", "COMPLETED"] }, payoutId: null },
    });
    if (!bookings.length) return fail("No settled bookings are pending for this agency.", 409);

    const settings = await getSettings();
    const gross = bookings.reduce((s, b) => s + b.settlementAmount, 0);
    const commission = bookings.reduce((s, b) => s + b.commissionAmount, 0);
    const scheduledDate = new Date(Date.now() + settings.payoutScheduleDays * 86400000);

    const payout = await db.payout.create({
      data: {
        agencyId: body.agencyId,
        reference: payoutReference(),
        grossAmount: gross,
        commissionAmount: commission,
        tdsAmount: 0,
        netAmount: gross,
        status: "PENDING",
        periodStart: bookings.reduce((min, b) => (b.createdAt < min ? b.createdAt : min), bookings[0].createdAt),
        periodEnd: new Date(),
        scheduledDate,
        bookings: { connect: bookings.map((b) => ({ id: b.id })) },
      },
    });
    await db.auditLog.create({
      data: { actorId: admin.id, actorRole: "ADMIN", actorName: admin.name, action: "PAYOUT_CREATED", entityType: "Payout", entityId: payout.id, metaJson: JSON.stringify({ agency: agency.name, gross, bookings: bookings.length }) },
    });
    if (agency.ownerUserId) {
      await runAutomation({
        workflow: "PAYOUT_CREATED", entityRef: payout.reference,
        notifications: [{ userId: agency.ownerUserId, audience: "AGENCY", title: "Payout scheduled", body: `Payout ${payout.reference} of ₹${(gross / 100).toLocaleString("en-IN")} is scheduled for release by ${scheduledDate.toLocaleDateString("en-IN")}.`, type: "PAYOUT", link: "#/partner/payouts" }],
        messages: [],
      });
    }
    return ok({ payout }, 201);
  } catch (err) {
    return handleError(err);
  }
}
