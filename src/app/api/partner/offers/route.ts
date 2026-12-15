import { db } from "@/lib/db";
import { requireAgency } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { getSettings } from "@/lib/settings";
import { parseJsonArray } from "@/lib/serialize";
import { discountPct } from "@/lib/money";

export async function GET() {
  try {
    const { agencyId } = await requireAgency();
    const agency = await db.agency.findUnique({ where: { id: agencyId }, select: { id: true } });
    const offers = agency ? await db.offer.findMany({ where: { agencyId }, orderBy: { createdAt: "desc" } }) : [];
    return ok({ offers: offers.map((o) => ({ ...o, inclusions: parseJsonArray(o.inclusionsJson), exclusions: parseJsonArray(o.exclusionsJson), terms: parseJsonArray(o.termsJson), blackoutDates: parseJsonArray(o.blackoutDatesJson) })) });
  } catch (err) {
    return handleError(err);
  }
}

interface OfferBody {
  title?: string; description?: string; categoryId?: string;
  originalPrice?: number; // rupees
  discountedPrice?: number; // rupees
  payRoute?: string;
  inclusions?: string[]; exclusions?: string[]; terms?: string[]; blackoutDates?: string[];
  dailyCap?: number | null; combinable?: boolean;
  expiresAt?: string; startsAt?: string | null;
}

export async function POST(req: Request) {
  try {
    const { agencyId } = await requireAgency();
    const body = await readJson<OfferBody>(req);

    const title = (body.title ?? "").trim();
    const original = Number(body.originalPrice);
    const discounted = Number(body.discountedPrice);
    const payRoute = ["ONLINE", "PAY_AT_AGENCY", "BOTH"].includes(body.payRoute ?? "") ? body.payRoute! : "BOTH";

    if (title.length < 5) return fail("Offer title must be at least 5 characters.", 422);
    if (!Number.isFinite(original) || original <= 0) return fail("Enter a valid original price.", 422);
    if (!Number.isFinite(discounted) || discounted <= 0) return fail("Enter a valid discounted price.", 422);
    if (discounted >= original) return fail("Discounted price must be lower than the original price.", 422);
    const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
    if (!expiresAt || expiresAt <= new Date()) return fail("Choose a future expiry date.", 422);
    if (payRoute !== "PAY_AT_AGENCY" && !(body.inclusions ?? []).length) {
      return fail("List at least one inclusion so customers know what they're paying for online.", 422);
    }

    const settings = await getSettings();
    const agency = await db.agency.findUnique({ where: { id: agencyId } });
    if (!agency || agency.status !== "APPROVED") return fail("Your agency must be approved before creating offers.", 403);

    const offer = await db.offer.create({
      data: {
        agencyId,
        categoryId: body.categoryId || agency.categoryId,
        title,
        description: (body.description ?? "").trim() || null,
        originalPrice: Math.round(original * 100),
        discountedPrice: Math.round(discounted * 100),
        discountPct: discountPct(Math.round(original * 100), Math.round(discounted * 100)),
        payRoute,
        inclusionsJson: JSON.stringify((body.inclusions ?? []).map((s) => s.trim()).filter(Boolean)),
        exclusionsJson: JSON.stringify((body.exclusions ?? []).map((s) => s.trim()).filter(Boolean)),
        termsJson: JSON.stringify((body.terms ?? []).map((s) => s.trim()).filter(Boolean)),
        blackoutDatesJson: body.blackoutDates?.length ? JSON.stringify(body.blackoutDates) : null,
        dailyCap: body.dailyCap && body.dailyCap > 0 ? body.dailyCap : null,
        combinable: body.combinable ?? false,
        startsAt: body.startsAt ? new Date(body.startsAt) : null,
        expiresAt,
        status: settings.requireOfferModeration ? "PENDING_REVIEW" : "ACTIVE",
      },
    });

    return ok({
      offer,
      message: settings.requireOfferModeration
        ? "Offer created and submitted for MediSave review. It goes live once approved."
        : "Offer created and live.",
    }, 201);
  } catch (err) {
    return handleError(err);
  }
}
