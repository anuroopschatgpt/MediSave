import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { getSettings, saveSettings, type PlatformSettings } from "@/lib/settings";

// GET /api/admin/settings
export async function GET() {
  try {
    await requireRole(ROLES.ADMIN);
    const settings = await getSettings();
    return ok({ settings });
  } catch (err) {
    return handleError(err);
  }
}

// PUT /api/admin/settings — update platform configuration (gateway keys stored in env, never returned here)
export async function PUT(req: Request) {
  try {
    const admin = await requireRole(ROLES.ADMIN);
    const body = await readJson<Partial<PlatformSettings>>(req);
    const allowed: Array<keyof PlatformSettings> = [
      "currency", "country", "taxLabel", "taxPct", "commissionPct", "platformFeePaise", "bookingFeePaise",
      "payoutScheduleDays", "cancellationWindowHours", "supportEmail", "supportPhone",
      "gatewayMode", "gatewayProvider", "requireOfferModeration", "abandonedCheckoutEnabled",
    ];
    const patch: Partial<PlatformSettings> = {};
    for (const key of allowed) {
      if (body[key] !== undefined) (patch as Record<string, unknown>)[key] = body[key];
    }
    // Guardrails
    if (patch.taxPct !== undefined && (patch.taxPct < 0 || patch.taxPct > 50)) return fail("Tax % must be between 0 and 50.", 422);
    if (patch.commissionPct !== undefined && (patch.commissionPct < 0 || patch.commissionPct > 50)) return fail("Commission % must be between 0 and 50.", 422);
    if (patch.gatewayMode === "LIVE" && !process.env.PAYMENT_GATEWAY_KEY_SECRET) {
      return fail("Cannot switch to LIVE mode: set the PAYMENT_GATEWAY_KEY_SECRET environment variable and configure your gateway keys first.", 409);
    }

    const settings = await saveSettings(patch);
    await db.auditLog.create({
      data: { actorId: admin.id, actorRole: "ADMIN", actorName: admin.name, action: "SETTINGS_UPDATED", entityType: "Settings", entityId: "platform", metaJson: JSON.stringify(patch) },
    });
    return ok({ settings });
  } catch (err) {
    return handleError(err);
  }
}
