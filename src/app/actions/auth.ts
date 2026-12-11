"use server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { BUSINESS_TIMEZONES, SUPPORTED_CURRENCY_CODES } from "@/lib/currencies";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  businessName: z.string().trim().min(2).max(100),
  currency: z.enum(SUPPORTED_CURRENCY_CODES).default("NGN"),
  timezone: z.enum(BUSINESS_TIMEZONES).default("UTC"),
  email: z.string().trim().email().max(190).transform(v => v.toLowerCase()),
  password: z.string().min(10).max(100)
});
export async function register(formData: FormData) {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error("Please check the registration details. Password must be at least 10 characters.");
  const { name, businessName, currency, timezone, email, password } = parsed.data;
  if (await prisma.user.findUnique({ where: { email } })) throw new Error("An account with this email already exists.");
  const base = businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "business";
  const slug = `${base}-${Math.random().toString(36).slice(2, 7)}`;
  const hash = await bcrypt.hash(password, 12);
  const result = await prisma.$transaction(async tx => {
    const business = await tx.business.create({ data: { name: businessName, slug, email, currency, timezone } });
    const user = await tx.user.create({ data: { name, email, passwordHash: hash, businessId: business.id, role: "OWNER" } });
    const plan = await tx.plan.findFirst({ where: { name: "Starter" } });
    if (plan) await tx.subscription.create({ data: { businessId: business.id, planId: plan.id, status: "TRIAL", startsAt: new Date(), endsAt: new Date(Date.now() + 14 * 86400000) } });
    return user;
  });
  await createSession(result);
  redirect("/dashboard");
}
export async function login(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new Error("Invalid email or password.");
  await createSession(user);
  redirect(user.role === "PLATFORM_ADMIN" ? "/admin" : "/dashboard");
}
