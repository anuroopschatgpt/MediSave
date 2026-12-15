import { db } from "@/lib/db";
import { ok, handleError } from "@/lib/api";
import { getSettings } from "@/lib/settings";
import { parseJsonObject } from "@/lib/serialize";

// GET /api/public/bootstrap — everything the SPA shell needs on first paint
export async function GET() {
  try {
    const [categories, cities, settings, blocks, testimonials, faqs] = await Promise.all([
      db.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
      db.city.findMany({ where: { active: true }, include: { localities: { orderBy: { name: "asc" } } }, orderBy: { name: "asc" } }),
      getSettings(),
      db.contentBlock.findMany({ where: { active: true } }),
      db.testimonial.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
      db.faq.findMany({ where: { active: true, audience: "CUSTOMER" }, orderBy: { sortOrder: "asc" } }),
    ]);

    const content: Record<string, unknown> = {};
    for (const b of blocks) content[b.key] = parseJsonObject(b.bodyJson) ?? { title: b.title };

    const agencyCount = await db.agency.count({ where: { status: "APPROVED" } });
    const offerCount = await db.offer.count({ where: { status: "ACTIVE", expiresAt: { gt: new Date() } } });

    return ok({
      categories,
      cities,
      content,
      testimonials,
      faqs,
      publicSettings: {
        currency: settings.currency,
        country: settings.country,
        supportEmail: settings.supportEmail,
        supportPhone: settings.supportPhone,
        taxLabel: settings.taxLabel,
        cancellationWindowHours: settings.cancellationWindowHours,
        payoutScheduleDays: settings.payoutScheduleDays,
        // Fee configuration is public rate data (no secrets) so checkout can
        // show the exact itemised total BEFORE payment (Finding 21)
        gatewayMode: settings.gatewayMode,
        platformFeePaise: settings.platformFeePaise,
        taxPct: settings.taxPct,
        bookingFeePaise: settings.bookingFeePaise,
      },
      stats: { agencyCount, offerCount },
    });
  } catch (err) {
    return handleError(err);
  }
}
