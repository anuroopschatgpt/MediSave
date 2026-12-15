import { db } from "@/lib/db";
import { ok, fail, handleError } from "@/lib/api";
import { publicAgency, publicOffer } from "@/lib/serialize";

// GET /api/public/city/[slug] — CMS city landing page
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const landing = await db.cityLanding.findUnique({ where: { slug }, include: { city: true } });
    if (!landing || !landing.active) return fail("Page not found.", 404);

    const agencies = await db.agency.findMany({
      where: { status: "APPROVED", cityId: landing.cityId },
      include: { category: true, city: true, locality: true, offers: { where: { status: "ACTIVE", expiresAt: { gt: new Date() } }, orderBy: { discountPct: "desc" }, take: 1 } },
      take: 12,
    });

    const categories = await db.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });

    return ok({
      landing: {
        slug: landing.slug,
        headline: landing.headline,
        subtext: landing.subtext,
        metaTitle: landing.metaTitle,
        metaDescription: landing.metaDescription,
        city: { name: landing.city.name, slug: landing.city.slug },
      },
      agencies: agencies.map((a) => ({ ...publicAgency(a), topOffers: a.offers.map((o) => publicOffer(o)) })),
      categories,
    });
  } catch (err) {
    return handleError(err);
  }
}
