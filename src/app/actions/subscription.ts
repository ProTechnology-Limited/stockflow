"use server";
import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function requestPlan(formData: FormData) {
  const { businessId } = await requireBusiness();
  const planId = String(formData.get("planId") || "");
  const plan = await prisma.plan.findUnique({ where: { id: planId } });
  if (!plan || !plan.active) throw new Error("Selected plan is unavailable.");
  const reference = `SFP-${Date.now()}-${Math.random().toString(36).slice(2,8).toUpperCase()}`;
  await prisma.$transaction(async tx => {
    const sub = await tx.subscription.create({ data: { businessId, planId, status: "PENDING" } });
    await tx.subscriptionPayment.create({ data: { businessId, subscriptionId: sub.id, amount: plan.monthlyPrice, reference, note: String(formData.get("note") || "").slice(0,500) } });
  });
  revalidatePath("/billing"); redirect("/billing?submitted=1");
}
