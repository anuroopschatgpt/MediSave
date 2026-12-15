import { db } from "@/lib/db";
import { requireAgency } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { parseJsonObject } from "@/lib/serialize";
import { notifyAgencyApplication, notifyAgencyStatus } from "@/lib/automations";

export async function GET() {
  try {
    const { agencyId, user } = await requireAgency();
    const agency = await db.agency.findUnique({
      where: { id: agencyId },
      include: { category: true, city: true, locality: true, documents: true },
    });
    if (!agency) return fail("Agency not found.", 404);
    const [categories, cities] = await Promise.all([
      db.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
      db.city.findMany({ where: { active: true }, include: { localities: true }, orderBy: { name: "asc" } }),
    ]);
    return ok({ agency: { ...agency, bank: parseJsonObject(agency.bankJson), hours: parseJsonObject(agency.hoursJson) }, ownerEmail: user.email, categories, cities });
  } catch (err) {
    return handleError(err);
  }
}

interface ProfileBody {
  action?: "SUBMIT";
  name?: string; legalName?: string; categoryId?: string; cityId?: string; localityId?: string;
  addressLine1?: string; addressLine2?: string; landmark?: string; pincode?: string;
  phone?: string; whatsapp?: string; email?: string; website?: string; about?: string;
  hours?: Record<string, { open?: string; close?: string; closed?: boolean }>;
  contactPerson?: string; payAtAgency?: boolean;
  gstin?: string; pan?: string; regNumber?: string;
  logoUrl?: string; // display picture uploaded via /api/uploads
  bank?: { accountName?: string; accountNumber?: string; ifsc?: string; bankName?: string };
  documents?: Array<{ type: string; fileName: string }>;
}

export async function PUT(req: Request) {
  try {
    const { agencyId, user } = await requireAgency();
    const body = await readJson<ProfileBody>(req);
    const current = await db.agency.findUnique({ where: { id: agencyId } });
    if (!current) return fail("Agency not found.", 404);

    if (body.action === "SUBMIT") {
      // Validate required fields before allowing submission for approval
      const required: Array<[string, unknown]> = [
        ["Agency name", current.name], ["Category", current.categoryId], ["City", current.cityId],
        ["Address", current.addressLine1], ["Phone", current.phone], ["About", current.about],
      ];
      const missing = required.filter(([, v]) => !v || String(v).trim() === "").map(([k]) => k);
      if (missing.length) return fail(`Please complete these fields before submitting: ${missing.join(", ")}.`, 422);
      if (current.status === "APPROVED") return fail("Your agency is already approved.", 409);

      await db.agency.update({ where: { id: agencyId }, data: { status: "PENDING", statusReason: null } });
      if (current.status === "DRAFT") {
        await notifyAgencyApplication({ id: current.id, name: current.name }, { id: user.id, name: user.name, email: user.email });
      } else {
        await notifyAgencyStatus(current, { id: user.id, email: user.email, name: user.name }, "CHANGES_REQUESTED_RESUBMITTED");
      }
      return ok({ success: true, status: "PENDING", message: "Application submitted for review." });
    }

    const data: Record<string, unknown> = {};
    for (const key of ["name", "legalName", "categoryId", "cityId", "localityId", "addressLine1", "addressLine2", "landmark", "pincode", "phone", "whatsapp", "email", "website", "about", "contactPerson"] as const) {
      if (body[key] !== undefined) data[key] = body[key];
    }
    if (body.payAtAgency !== undefined) data.payAtAgency = body.payAtAgency;
    if (body.logoUrl !== undefined) data.logoUrl = body.logoUrl || null;
    if (body.gstin !== undefined) data.gstin = body.gstin;
    if (body.pan !== undefined) data.pan = body.pan;
    if (body.regNumber !== undefined) data.regNumber = body.regNumber;
    if (body.hours) data.hoursJson = JSON.stringify(body.hours);
    if (body.bank) data.bankJson = JSON.stringify(body.bank);
    if (typeof data.name === "string" && data.name.trim()) {
      data.logoText = String(data.name).split(" ").map((w: string) => w[0]).slice(0, 2).join("").toUpperCase();
    }

    await db.agency.update({ where: { id: agencyId }, data });

    if (body.documents?.length) {
      await db.agencyDocument.createMany({
        data: body.documents.map((d) => ({ agencyId, type: d.type, fileName: d.fileName, status: "PENDING" })),
      });
    }

    return ok({ success: true });
  } catch (err) {
    return handleError(err);
  }
}
