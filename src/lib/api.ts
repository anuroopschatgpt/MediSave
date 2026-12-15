import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth";
import { Prisma } from "@prisma/client";

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...(extra ?? {}) }, { status });
}

export function handleError(err: unknown) {
  if (err instanceof AuthError) return fail(err.message, err.status);
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return fail("A record with this value already exists.", 409);
    if (err.code === "P2025") return fail("Record not found.", 404);
  }
  console.error("[api]", err);
  return fail("Something went wrong. Please try again.", 500);
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new AuthError("Invalid request body.", 400);
  }
}

/** Basic Indian mobile number check: 10 digits, optional +91 / 0 prefix */
export function isValidIndianPhone(phone: string): boolean {
  return /^(\+91[\-\s]?|0)?[6-9]\d{9}$/.test(phone.trim());
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
