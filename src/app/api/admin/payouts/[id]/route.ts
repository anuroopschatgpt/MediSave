import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { runAutomation } from "@/lib/automations";

// PATCH /api/admin/payouts/[id] — mark processing / paid / on hold
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireRole(ROLES.ADMIN);
    const { id } = await ctx.params;
    const body = await readJson<{ action?: string; paymentRef?: string; notes?: string }>(req);
    const payout = await db.payout.findUnique({ where: { id }, include: { agency: true } });
    if (!payout) return fail("Payout not found.", 404);

    const actions: Record<string, { status: string; extra: Record<string, unknown> }> = {
      process: { status: "PROCESSING", extra: {} },
      pay: { status: "PAID", extra: { paidAt: new Date(), paymentRef: body.paymentRef ?? null } },
      hold: { status: "ON_HOLD", extra: { notes: body.notes ?? "On hold by admin" } },
      release: { status: "PENDING", extra: { notes: null } },
    };
    const a = actions[body.action ?? ""];
    if (!a) return fail("Unknown payout action.", 422);
    if (body.action === "pay" && payout.status === "PAID") return fail("Payout is already marked paid.", 409);

    await db.payout.update({ where: { id }, data: { status: a.status, ...a.extra } });
    await db.auditLog.create({
      data: { actorId: admin.id, actorRole: "ADMIN", actorName: admin.name, action: `PAYOUT_${body.action?.toUpperCase()}`, entityType: "Payout", entityId: id, metaJson: JSON.stringify({ reference: payout.reference, agency: payout.agency.name }) },
    });
    if (payout.agency.ownerUserId && body.action === "pay") {
      await runAutomation({
        workflow: "PAYOUT_PAID", entityRef: payout.reference,
        notifications: [{ userId: payout.agency.ownerUserId, audience: "AGENCY", title: "Payout paid", body: `Payout ${payout.reference} of ₹${(payout.netAmount / 100).toLocaleString("en-IN")} has been transferred to your bank account.`, type: "PAYOUT", link: "#/partner/payouts" }],
        messages: [],
      });
    }
    return ok({ success: true });
  } catch (err) {
    return handleError(err);
  }
}
