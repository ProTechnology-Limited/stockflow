import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import type { User } from "@prisma/client";

const secret = process.env.SESSION_SECRET;
if (!secret || secret.length < 32) {
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET must be at least 32 characters.");
}
const key = new TextEncoder().encode(secret || "local-development-secret-change-this-32chars");

export async function createSession(user: Pick<User, "id" | "role" | "businessId">) {
  const token = await new SignJWT({ role: user.role, businessId: user.businessId })
    .setProtectedHeader({ alg: "HS256" }).setSubject(user.id)
    .setIssuedAt().setExpirationTime("7d").sign(key);
  cookies().set("stockflow_session", token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7
  });
}

export async function getSession() {
  const token = cookies().get("stockflow_session")?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key);
    if (!payload.sub) return null;
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    return user;
  } catch { return null; }
}

export async function requireUser() {
  const user = await getSession();
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}

export async function requirePlatformAdmin() {
  const user = await requireUser();
  if (user.role !== "PLATFORM_ADMIN") throw new Error("FORBIDDEN");
  return user;
}
