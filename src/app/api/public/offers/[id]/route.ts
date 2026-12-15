import { db } from "@/lib/db";
import { ok, fail, handleError } from "@/lib/api";
import { publicAgency, parseJsonArray } from "@/lib/serialize";

// GET /api/public/offers/[id] — offer detail with full terms
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const offer = await db.offer.findUnique({
      where: { id },
      include: { agency: { include: { category: true, city: true, locality: true } } },
    });
    if (!offer || offer.status !== "ACTIVE" || offer.agency.status !== "APPROVED") {
      return fail("This offer is no longer available.", 404);
    }
    const expired = offer.expiresAt < new Date();
    return ok({
      offer: {
        id: offer.id,
        title: offer.title,
        description: offer.description,
        originalPrice: offer.originalPrice,
        discountedPrice: offer.discountedPrice,
        discountPct: offer.discountPct,
        payRoute: offer.payRoute,
        dailyCap: offer.dailyCap,
        combinable: offer.combinable,
        expiresAt: offer.expiresAt,
        inclusions: parseJsonArray(offer.inclusionsJson),
        exclusions: parseJsonArray(offer.exclusionsJson),
        terms: parseJsonArray(offer.termsJson),
        blackoutDates: parseJsonArray(offer.blackoutDatesJson),
      },
      agency: publicAgency(offer.agency),
      expired,
    });
  } catch (err) {
    return handleError(err);
  }
}
