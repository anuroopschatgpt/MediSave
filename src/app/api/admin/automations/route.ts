import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";
import { ROLES } from "@/lib/constants";

// GET /api/admin/automations — automation runs + message log + abandoned checkouts
export async function GET() {
  try {
    await requireRole(ROLES.ADMIN);
    const [runs, messages, abandonedRows] = await Promise.all([
      db.automationLog.findMany({ orderBy: { createdAt: "desc" }, take: 60 }),
      db.messageLog.findMany({ orderBy: { createdAt: "desc" }, take: 60 }),
      db.abandonedCheckout.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    ]);
    const offers = await db.offer.findMany({
      where: { id: { in: abandonedRows.map((a) => a.offerId) } },
      select: { id: true, title: true },
    });
    const abandoned = abandonedRows.map((a) => ({ ...a, offer: offers.find((o) => o.id === a.offerId) ?? null }));
    return ok({ runs, messages, abandoned });
  } catch (err) {
    return handleError(err);
  }
}
