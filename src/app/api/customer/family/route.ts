import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { ROLES } from "@/lib/constants";

const RELATIONS = ["Spouse", "Son", "Daughter", "Parent", "Sibling", "Other"];

// GET /api/customer/family — list the signed-in customer's family members
export async function GET() {
  try {
    const user = await requireRole(ROLES.CUSTOMER);
    const members = await db.familyMember.findMany({
      where: { userId: user.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return ok({ members });
  } catch (err) {
    return handleError(err);
  }
}

// POST /api/customer/family — add a family member { name, relation }
export async function POST(req: Request) {
  try {
    const user = await requireRole(ROLES.CUSTOMER);
    const body = await readJson<{ name?: string; relation?: string }>(req);

    const name = (body.name ?? "").trim();
    if (name.length < 2) return fail("Please enter the family member's name.", 422);
    if (name.length > 60) return fail("Name is too long (max 60 characters).", 422);
    if (!body.relation || !RELATIONS.includes(body.relation)) {
      return fail("Select a valid relation.", 422);
    }

    const count = await db.familyMember.count({ where: { userId: user.id } });
    if (count >= 10) return fail("You can add up to 10 family members.", 422);

    const member = await db.familyMember.create({
      data: { userId: user.id, name, relation: body.relation, sortOrder: count + 1 },
    });
    return ok({ member }, 201);
  } catch (err) {
    return handleError(err);
  }
}

// DELETE /api/customer/family?id=... — remove own family member
export async function DELETE(req: Request) {
  try {
    const user = await requireRole(ROLES.CUSTOMER);
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return fail("Missing family member id.", 422);

    const member = await db.familyMember.findUnique({ where: { id } });
    if (!member || member.userId !== user.id) {
      return fail("Family member not found.", 404);
    }
    await db.familyMember.delete({ where: { id } });
    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
