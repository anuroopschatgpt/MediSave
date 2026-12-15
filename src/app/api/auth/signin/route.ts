import { db } from "@/lib/db";
import { verifyPassword, createSession } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const { email, password } = await readJson<{ email?: string; password?: string }>(req);
    if (!email || !password) return fail("Email and password are required.", 422);
    const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user) return fail("Invalid email or password.", 401);
    if (user.status !== "ACTIVE") return fail("This account is suspended. Contact support for help.", 403);
    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) return fail("Invalid email or password.", 401);
    await createSession(user.id);
    return ok({
      user: { id: user.id, name: user.name, email: user.email, role: user.role, agencyId: user.agencyId, phone: user.phone },
    });
  } catch (err) {
    return handleError(err);
  }
}
