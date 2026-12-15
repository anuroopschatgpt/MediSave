import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, fail, handleError, readJson, isValidIndianPhone } from "@/lib/api";
import { ROLES } from "@/lib/constants";

// GET /api/customer/profile — profile + preferences
export async function GET() {
  try {
    const user = await requireRole(ROLES.CUSTOMER);
    const profile = await db.customerProfile.findUnique({ where: { userId: user.id } });
    return ok({ user, profile });
  } catch (err) {
    return handleError(err);
  }
}

// PUT /api/customer/profile — update profile & communication preferences
export async function PUT(req: Request) {
  try {
    const user = await requireRole(ROLES.CUSTOMER);
    const body = await readJson<{
      name?: string; phone?: string; city?: string; communication?: string;
      emailConsent?: boolean; whatsappConsent?: boolean; address?: string;
      age?: number | null; gender?: string; avatarUrl?: string;
    }>(req);

    if (body.phone !== undefined && body.phone && !isValidIndianPhone(body.phone)) {
      return fail("Please enter a valid 10-digit Indian mobile number.", 422);
    }
    if (body.communication && !["EMAIL", "SMS", "WHATSAPP", "ALL", "NONE"].includes(body.communication)) {
      return fail("Invalid communication preference.", 422);
    }
    if (body.age !== undefined && body.age !== null && (!Number.isInteger(body.age) || body.age < 1 || body.age > 120)) {
      return fail("Please enter a valid age.", 422);
    }
    if (body.gender !== undefined && body.gender && !["FEMALE", "MALE", "OTHER"].includes(body.gender)) {
      return fail("Invalid gender value.", 422);
    }

    const updated = await db.user.update({
      where: { id: user.id },
      data: {
        ...(body.name ? { name: body.name.trim() } : {}),
        ...(body.phone !== undefined ? { phone: body.phone || null } : {}),
        ...(body.emailConsent !== undefined ? { emailConsent: body.emailConsent } : {}),
        ...(body.whatsappConsent !== undefined ? { whatsappConsent: body.whatsappConsent } : {}),
      },
    });
    const profile = await db.customerProfile.upsert({
      where: { userId: user.id },
      update: {
        ...(body.city !== undefined ? { city: body.city } : {}),
        ...(body.communication ? { communication: body.communication } : {}),
        ...(body.address !== undefined ? { address: body.address } : {}),
        ...(body.age !== undefined ? { age: body.age } : {}),
        ...(body.gender !== undefined ? { gender: body.gender || null } : {}),
        ...(body.avatarUrl !== undefined ? { avatarUrl: body.avatarUrl || null } : {}),
      },
      create: {
        userId: user.id, city: body.city ?? null, communication: body.communication ?? "EMAIL",
        address: body.address ?? null,
        ...(body.age !== undefined ? { age: body.age } : {}),
        ...(body.gender ? { gender: body.gender } : {}),
        ...(body.avatarUrl ? { avatarUrl: body.avatarUrl } : {}),
      },
    });
    return ok({ user: { ...updated, passwordHash: undefined }, profile });
  } catch (err) {
    return handleError(err);
  }
}
