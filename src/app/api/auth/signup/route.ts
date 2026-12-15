import { db } from "@/lib/db";
import { hashPassword, createSession } from "@/lib/auth";
import { ok, fail, handleError, readJson, isValidEmail, isValidIndianPhone } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { notifySignupWelcome } from "@/lib/automations";

interface SignupBody {
  role?: string;
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
  emailConsent?: boolean;
  whatsappConsent?: boolean;
  agency?: {
    name?: string;
    categoryId?: string;
    cityId?: string;
    addressLine1?: string;
    phone?: string;
  };
}

export async function POST(req: Request) {
  try {
    const body = await readJson<SignupBody>(req);
    const role = body.role === ROLES.AGENCY ? ROLES.AGENCY : ROLES.CUSTOMER;
    const name = (body.name ?? "").trim();
    const email = (body.email ?? "").trim().toLowerCase();
    const phone = (body.phone ?? "").trim();
    const password = body.password ?? "";

    if (name.length < 2) return fail("Please enter your full name.", 422);
    if (!isValidEmail(email)) return fail("Please enter a valid email address.", 422);
    if (phone && !isValidIndianPhone(phone)) return fail("Please enter a valid 10-digit Indian mobile number.", 422);
    if (password.length < 8) return fail("Password must be at least 8 characters.", 422);

    const existing = await db.user.findUnique({ where: { email } });
    if (existing) return fail("An account with this email already exists. Try signing in instead.", 409);

    const passwordHash = await hashPassword(password);
    const user = await db.user.create({
      data: {
        email,
        name,
        phone: phone || null,
        passwordHash,
        role,
        emailConsent: body.emailConsent ?? true,
        whatsappConsent: body.whatsappConsent ?? false,
      },
    });

    if (role === ROLES.CUSTOMER) {
      await db.customerProfile.create({ data: { userId: user.id } });
      await notifySignupWelcome({ id: user.id, name: user.name, email: user.email, role });
    } else {
      // Agency partner registration — creates a DRAFT agency; submitted for approval from the portal
      const agencyName = (body.agency?.name ?? "").trim() || `${name}'s Agency`;
      const city = await db.city.findFirst();
      const category = await db.category.findFirst();
      const agency = await db.agency.create({
        data: {
          slug: `${agencyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${user.id.slice(-5)}`,
          name: agencyName,
          categoryId: body.agency?.categoryId || category?.id || "",
          cityId: body.agency?.cityId || city?.id || "",
          addressLine1: body.agency?.addressLine1 ?? "",
          phone: body.agency?.phone ?? phone ?? null,
          email,
          contactPerson: name,
          status: "DRAFT",
          logoText: agencyName.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase(),
          ownerUserId: user.id,
        },
      });
      await db.user.update({ where: { id: user.id }, data: { agencyId: agency.id } });
    }

    await createSession(user.id);
    const fresh = await db.user.findUnique({ where: { id: user.id }, select: { id: true, name: true, email: true, role: true, agencyId: true } });
    return ok({ user: fresh }, 201);
  } catch (err) {
    return handleError(err);
  }
}
