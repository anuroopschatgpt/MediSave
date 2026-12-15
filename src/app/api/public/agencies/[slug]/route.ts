import { db } from "@/lib/db";
import { ok, fail, handleError } from "@/lib/api";
import { publicAgency, publicOffer, parseJsonArray } from "@/lib/serialize";

// GET /api/public/agencies/[slug] — full agency detail (public view)
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const agency = await db.agency.findUnique({
      where: { slug },
      include: {
        category: true,
        city: true,
        locality: true,
        offers: {
          where: { status: "ACTIVE", expiresAt: { gt: new Date() } },
          orderBy: { discountPct: "desc" },
        },
        services: { where: { active: true }, orderBy: { sortOrder: "asc" } },
        reviews: {
          where: { status: "PUBLISHED" },
          orderBy: { createdAt: "desc" },
          take: 10,
          include: { customer: { select: { name: true } } },
        },
      },
    });
    if (!agency || agency.status !== "APPROVED") return fail("Agency not found.", 404);

    // Increment view count (fire & forget)
    db.agency.update({ where: { id: agency.id }, data: { viewCount: { increment: 1 } } }).catch(() => null);

    const similar = await db.agency.findMany({
      where: { status: "APPROVED", id: { not: agency.id }, categoryId: agency.categoryId },
      include: { category: true, city: true, locality: true, offers: { where: { status: "ACTIVE", expiresAt: { gt: new Date() } }, take: 1, orderBy: { discountPct: "desc" } } },
      take: 4,
    });

    return ok({
      agency: {
        ...publicAgency(agency),
        legalName: agency.legalName,
        email: agency.email,
        website: agency.website,
        addressLine2: agency.addressLine2,
        gstin: agency.gstin,
      },
      offers: agency.offers.map((o) => ({
        ...publicOffer(o),
        inclusions: parseJsonArray(o.inclusionsJson),
        exclusions: parseJsonArray(o.exclusionsJson),
        terms: parseJsonArray(o.termsJson),
        blackoutDates: parseJsonArray(o.blackoutDatesJson),
      })),
      services: agency.services,
      reviews: agency.reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        createdAt: r.createdAt,
        customerName: r.customer?.name ?? "MediSave customer",
      })),
      similar: similar.map((s) => ({ ...publicAgency(s), topOffers: s.offers.map((o) => publicOffer(o)) })),
    });
  } catch (err) {
    return handleError(err);
  }
}
