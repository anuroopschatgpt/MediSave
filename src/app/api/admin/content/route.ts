import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { ROLES } from "@/lib/constants";

// GET /api/admin/content — CMS: content blocks, FAQs, testimonials, city landings
export async function GET() {
  try {
    await requireRole(ROLES.ADMIN);
    const [blocks, faqs, testimonials, landings] = await Promise.all([
      db.contentBlock.findMany({ orderBy: { key: "asc" } }),
      db.faq.findMany({ orderBy: [{ audience: "asc" }, { sortOrder: "asc" }] }),
      db.testimonial.findMany({ orderBy: { sortOrder: "asc" } }),
      db.cityLanding.findMany({ include: { city: { select: { name: true } } }, orderBy: { slug: "asc" } }),
    ]);
    return ok({ blocks, faqs, testimonials, landings });
  } catch (err) {
    return handleError(err);
  }
}

// PUT /api/admin/content — update any CMS entity
export async function PUT(req: Request) {
  try {
    const admin = await requireRole(ROLES.ADMIN);
    const body = await readJson<{
      type?: string; id?: string; key?: string; title?: string; body?: unknown;
      question?: string; answer?: string; audience?: string; active?: boolean; sortOrder?: number;
      headline?: string; subtext?: string; name?: string; role?: string; city?: string; quote?: string; rating?: number;
      isPlaceholder?: boolean;
      metaTitle?: string; metaDescription?: string;
    }>(req);
    if (!body.type) return fail("Missing content type.", 422);

    const audit = (action: string, entityId: string, meta: Record<string, unknown>) =>
      db.auditLog.create({ data: { actorId: admin.id, actorRole: "ADMIN", actorName: admin.name, action, entityType: body.type!, entityId, metaJson: JSON.stringify(meta) } });

    if (body.type === "BLOCK") {
      if (!body.key) return fail("Missing block key.", 422);
      const block = await db.contentBlock.update({
        where: { key: body.key },
        data: { title: body.title, bodyJson: JSON.stringify(body.body ?? {}) },
      });
      await audit("CONTENT_UPDATED", block.id, { key: body.key });
      return ok({ success: true });
    }
    if (body.type === "FAQ") {
      if (!body.id) return fail("Missing FAQ id.", 422);
      await db.faq.update({
        where: { id: body.id },
        data: {
          ...(body.question ? { question: body.question } : {}),
          ...(body.answer ? { answer: body.answer } : {}),
          ...(body.audience ? { audience: body.audience } : {}),
          ...(body.active !== undefined ? { active: body.active } : {}),
        },
      });
      await audit("FAQ_UPDATED", body.id, {});
      return ok({ success: true });
    }
    if (body.type === "TESTIMONIAL") {
      if (!body.id) return fail("Missing testimonial id.", 422);
      await db.testimonial.update({
        where: { id: body.id },
        data: {
          ...(body.name ? { name: body.name } : {}),
          ...(body.quote ? { quote: body.quote } : {}),
          ...(body.isPlaceholder !== undefined ? { isPlaceholder: body.isPlaceholder } : {}),
          ...(body.active !== undefined ? { active: body.active } : {}),
        },
      });
      await audit("TESTIMONIAL_UPDATED", body.id, {});
      return ok({ success: true });
    }
    if (body.type === "LANDING") {
      if (!body.id) return fail("Missing landing id.", 422);
      await db.cityLanding.update({
        where: { id: body.id },
        data: {
          ...(body.headline ? { headline: body.headline } : {}),
          ...(body.subtext ? { subtext: body.subtext } : {}),
          ...(body.metaTitle ? { metaTitle: body.metaTitle } : {}),
          ...(body.metaDescription ? { metaDescription: body.metaDescription } : {}),
          ...(body.active !== undefined ? { active: body.active } : {}),
        },
      });
      await audit("LANDING_UPDATED", body.id, {});
      return ok({ success: true });
    }
    return fail("Unknown content type.", 422);
  } catch (err) {
    return handleError(err);
  }
}
