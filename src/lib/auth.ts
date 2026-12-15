import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { ROLES, type Role } from "@/lib/constants";
import { createRandomToken } from "@/lib/crypto";

const COOKIE = "ms_session";
const SESSION_DAYS = 30;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function createSession(userId: string): Promise<void> {
  const token = createRandomToken(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.session.create({ data: { token, userId, expiresAt } });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: false, // set true behind HTTPS / custom domain
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { token } });
  jar.delete(COOKIE);
}

export interface AuthedUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
  status: string;
  agencyId: string | null;
  emailConsent: boolean;
  whatsappConsent: boolean;
}

export async function getSessionUser(): Promise<AuthedUser | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => null);
    return null;
  }
  const u = session.user;
  if (u.status !== "ACTIVE") return null;
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    phone: u.phone,
    role: u.role as Role,
    status: u.status,
    agencyId: u.agencyId,
    emailConsent: u.emailConsent,
    whatsappConsent: u.whatsappConsent,
  };
}

/** Throws an Response-friendly AuthError if unauthorized. Use in route handlers. */
export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function requireUser(): Promise<AuthedUser> {
  const user = await getSessionUser();
  if (!user) throw new AuthError("Please sign in to continue.", 401);
  return user;
}

export async function requireRole(...roles: Role[]): Promise<AuthedUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) throw new AuthError("You do not have access to this resource.", 403);
  return user;
}

export async function requireAgency(): Promise<{ user: AuthedUser; agencyId: string }> {
  const user = await requireRole(ROLES.AGENCY);
  if (!user.agencyId) throw new AuthError("No agency linked to this account.", 403);
  return { user, agencyId: user.agencyId };
}
