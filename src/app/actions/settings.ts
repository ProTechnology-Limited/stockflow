"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { BUSINESS_TIMEZONES, SUPPORTED_CURRENCY_CODES } from "@/lib/currencies";

const settingsSchema = z.object({
  currency: z.enum(SUPPORTED_CURRENCY_CODES),
  timezone: z.enum(BUSINESS_TIMEZONES)
});

export async function updateBusinessCurrency(formData: FormData) {
  const { businessId, user } = await requireBusiness();
  if (user.role !== "OWNER") throw new Error("Only a business owner can change workspace settings.");
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error("Select a supported currency and business timezone.");
  const [business, sales, purchases, expenses] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { currency: true } }),
    prisma.sale.count({ where: { businessId } }),
    prisma.purchase.count({ where: { businessId } }),
    prisma.expense.count({ where: { businessId } })
  ]);
  if (business.currency !== parsed.data.currency && sales + purchases + expenses > 0) {
    throw new Error("Currency cannot be changed after financial activity is recorded because historical amounts are not automatically converted.");
  }
  await prisma.business.update({ where: { id: businessId }, data: parsed.data });
  revalidatePath("/", "layout");
  redirect("/settings?updated=1");
}
