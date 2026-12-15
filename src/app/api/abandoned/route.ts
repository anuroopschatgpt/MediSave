import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { notifyAbandonedCheckout } from "@/lib/automations";
import { getSettings } from "@/lib/settings";

// POST /api/abandoned — capture abandoned checkout leads (only where consent captured)
export async function POST(req: Request) {
  try {
    const user = await requireUser().catch(() => null);
    const body = await readJson<{ offerId?: string; stepReached?: number; name?: string; email?: string; phone?: string; consent?: boolean }>(req);
    if (!body.offerId) return fail("Missing offer.", 422);

    const settings = await getSettings();
    if (!settings.abandonedCheckoutEnabled) return ok({ saved: false });

    const consent = body.consent === true;
    const lead = await db.abandonedCheckout.create({
      data: {
        offerId: body.offerId,
        customerId: user?.id ?? null,
        name: body.name ?? user?.name ?? null,
        email: body.email ?? user?.email ?? null,
        phone: body.phone ?? user?.phone ?? null,
        stepReached: body.stepReached ?? 1,
        consent,
      },
    });

    if (consent && lead.email) {
      const offer = await db.offer.findUnique({ where: { id: body.offerId }, select: { title: true } });
      if (offer) {
        // Reminder is queued; the send happens via the scheduled automations runner
        await notifyAbandonedCheckout(lead, offer.title, consent);
        await db.abandonedCheckout.update({ where: { id: lead.id }, data: { reminderSentAt: new Date() } });
      }
    }

    return ok({ saved: true }, 201);
  } catch (err) {
    return handleError(err);
  }
}
