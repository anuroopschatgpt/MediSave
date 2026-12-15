import { db } from "@/lib/db";
import { ok, handleError } from "@/lib/api";
import { publicAgency, publicOffer } from "@/lib/serialize";

// GET /api/public/search — filterable, sortable listing of offers + agencies
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    const category = url.searchParams.get("category") ?? "";
    const city = url.searchParams.get("city") ?? "";
    const locality = url.searchParams.get("locality") ?? "";
    const minDiscount = Number(url.searchParams.get("minDiscount") ?? 0) || 0;
    const maxPrice = Number(url.searchParams.get("maxPrice") ?? 0) || 0; // rupees
    const minPrice = Number(url.searchParams.get("minPrice") ?? 0) || 0;
    const minRating = Number(url.searchParams.get("minRating") ?? 0) || 0;
    const payAtAgency = url.searchParams.get("payAtAgency") === "1";
    const verifiedOnly = url.searchParams.get("verified") === "1";
    const sort = url.searchParams.get("sort") ?? "recommended";
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 12), 40);
    const offset = Math.max(Number(url.searchParams.get("offset") ?? 0) || 0, 0);

    const now = new Date();
    const agencyWhere: Record<string, unknown> = { status: "APPROVED" };
    if (verifiedOnly) agencyWhere.verified = true;
    if (minRating > 0) agencyWhere.ratingAvg = { gte: minRating };
    if (payAtAgency) agencyWhere.payAtAgency = true;
    if (city) agencyWhere.city = { slug: city };
    if (locality) agencyWhere.localityId = locality;

    const categoryFilter = category ? { slug: category } : undefined;
    if (categoryFilter) agencyWhere.category = categoryFilter;

    const OR: Array<Record<string, unknown>> = [];
    if (q) {
      OR.push(
        { name: { contains: q } },
        { about: { contains: q } },
        { addressLine1: { contains: q } },
        { landmark: { contains: q } },
        { locality: { name: { contains: q } } },
        { city: { name: { contains: q } } },
        { category: { name: { contains: q } } },
        { services: { some: { name: { contains: q } } } },
        { offers: { some: { title: { contains: q } } } }
      );
      agencyWhere.OR = OR;
    }

    const agencies = await db.agency.findMany({
      where: agencyWhere,
      include: {
        category: true,
        city: true,
        locality: true,
        offers: {
          where: { status: "ACTIVE", expiresAt: { gt: now } },
          // Stable mixed order — the % badge on partner cards then varies
          // (10/15/20) instead of every agency advertising its 20% top offer.
          orderBy: { id: "asc" },
          take: 6,
        },
      },
      take: 60,
    });

    // Offers from the matching agencies (further filterable by price/discount)
    const offerWhere: Record<string, unknown> = {
      status: "ACTIVE",
      expiresAt: { gt: now },
      agency: agencyWhere,
    };
    if (minDiscount > 0) offerWhere.discountPct = { gte: minDiscount };
    if (minPrice > 0 || maxPrice > 0) {
      const dp: Record<string, number> = {};
      if (minPrice > 0) dp.gte = minPrice * 100;
      if (maxPrice > 0) dp.lte = maxPrice * 100;
      offerWhere.discountedPrice = dp;
    }

    // Default ("recommended") feed order is a stable arbitrary order so the
    // 10% / 15% / 20% discount tiers MIX on the home & search feeds instead of
    // every card showing 20%. Explicit sorts (Highest discount / price) still
    // apply when the user picks them.
    let offerSort: Record<string, string> = { id: "asc" };
    if (sort === "discount") offerSort = { discountPct: "desc" };
    if (sort === "price_asc") offerSort = { discountedPrice: "asc" };
    if (sort === "price_desc") offerSort = { discountedPrice: "desc" };

    const offers = await db.offer.findMany({
      where: offerWhere,
      include: { agency: { include: { category: true, city: true, locality: true } } },
      orderBy: offerSort,
      skip: offset,
      take: limit,
    });

    // True totals so the UI can say "Showing X of Y" instead of a silent cap
    const [totalAgencies, totalOffers] = await Promise.all([
      db.agency.count({ where: agencyWhere }),
      db.offer.count({ where: offerWhere }),
    ]);

    // Recommended: curated blend — rating × discount, stable and non-misleading
    let agencyList = agencies.map((a) => ({
      ...publicAgency(a),
      topOffers: a.offers.slice(0, 1).map((o) => publicOffer(o)),
      bestDiscount: a.offers.reduce((m, o) => Math.max(m, o.discountPct), 0),
    }));
    if (sort === "rating") agencyList = agencyList.sort((a, b) => b.ratingAvg - a.ratingAvg);
    else if (sort === "discount") agencyList = agencyList.sort((a, b) => b.bestDiscount - a.bestDiscount);
    else if (sort === "recommended") agencyList = agencyList.sort((a, b) => b.ratingAvg * 20 + b.bestDiscount - (a.ratingAvg * 20 + a.bestDiscount));

    return ok({
      agencies: agencyList.slice(0, limit),
      offers: offers.map((o) => publicOffer(o, true)),
      counts: { agencies: totalAgencies, offers: totalOffers, offset, returnedOffers: offers.length },
    });
  } catch (err) {
    return handleError(err);
  }
}
