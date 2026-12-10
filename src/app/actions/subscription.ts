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
  const reference = `SFM-${Date.now()}-${Math.random().toString(36).slice(2,8).toUpperCase()}`;
  const payment = await prisma.$transaction(async tx => {
    const sub = await tx.subscription.create({ data: { businessId, planId, status: "PENDING" } });
    return tx.subscriptionPayment.create({
      data: { businessId, subscriptionId: sub.id, amount: plan.monthlyPrice, reference,
        note: String(formData.get("note") || "").slice(0,500), paymentMethod: "MANUAL_BANK_TRANSFER" }
    });
  });
  revalidatePath("/billing");
  redirect(`/billing?payment=${encodeURIComponent(payment.reference)}`);
}

/** This records the customer's claim only. It never activates a subscription. */
export async function confirmManualTransfer(formData: FormData) {
  const { businessId } = await requireBusiness();
  const paymentId = String(formData.get("paymentId") || "");
  const payment = await prisma.subscriptionPayment.findFirst({
    where: { id: paymentId, businessId, paymentMethod: "MANUAL_BANK_TRANSFER" }
  });
  if (!payment || payment.status !== "PENDING") throw new Error("Payment cannot be submitted.");
  await prisma.subscriptionPayment.update({
    where: { id: payment.id },
    data: { customerConfirmedAt: payment.customerConfirmedAt || new Date() }
  });
  revalidatePath("/billing");
  redirect("/billing?declared=1");
}
