import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { publicAgency, publicOffer } from "@/lib/serialize";

// GET /api/saved — favourites (agencies + offers)
export async function GET() {
  try {
    const user = await requireUser();
    const items = await db.savedItem.findMany({
      where: { customerId: user.id },
      include: {
        agency: { include: { category: true, city: true, locality: true, offers: { where: { status: "ACTIVE", expiresAt: { gt: new Date() } }, take: 1, orderBy: { discountPct: "desc" } } } },
        offer: { include: { agency: { include: { category: true, city: true, locality: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });
    return ok({
      agencies: items.filter((i) => i.type === "AGENCY" && i.agency).map((i) => ({ savedId: i.id, agency: publicAgency(i.agency!), topOffers: i.agency!.offers.map((o) => publicOffer(o)) })),
      offers: items.filter((i) => i.type === "OFFER" && i.offer).map((i) => ({ savedId: i.id, offer: publicOffer(i.offer!, true) })),
    });
  } catch (err) {
    return handleError(err);
  }
}

// POST /api/saved — toggle a favourite
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await readJson<{ type?: string; agencyId?: string; offerId?: string }>(req);
    const type = body.type === "AGENCY" ? "AGENCY" : "OFFER";
    const where = type === "AGENCY" ? { agencyId: body.agencyId } : { offerId: body.offerId };
    if (type === "AGENCY" && !body.agencyId) return fail("Missing agency.", 422);
    if (type === "OFFER" && !body.offerId) return fail("Missing offer.", 422);

    const existing = await db.savedItem.findFirst({ where: { customerId: user.id, type, ...where } });
    if (existing) {
      await db.savedItem.delete({ where: { id: existing.id } });
      return ok({ saved: false });
    }
    await db.savedItem.create({
      data: { customerId: user.id, type, agencyId: body.agencyId ?? null, offerId: body.offerId ?? null },
    });
    return ok({ saved: true }, 201);
  } catch (err) {
    return handleError(err);
  }
}
