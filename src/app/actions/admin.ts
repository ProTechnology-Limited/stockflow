"use server";
import { prisma } from "@/lib/prisma";
import { requirePlatformAdmin } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export async function reviewPayment(formData: FormData) {
  const admin = await requirePlatformAdmin();
  const paymentId = String(formData.get("paymentId") || "");
  const decision = String(formData.get("decision") || "");
  if (!["APPROVED","REJECTED"].includes(decision)) throw new Error("Invalid decision.");
  await prisma.$transaction(async tx => {
    const payment = await tx.subscriptionPayment.findUnique({ where: { id: paymentId } });
    // Paystack payments are never manually approved; only the signed webhook/verify API can approve them.
    if (!payment || payment.status !== "PENDING" || payment.paymentMethod !== "MANUAL_BANK_TRANSFER" || !payment.customerConfirmedAt) {
      throw new Error("Payment is not awaiting manual verification.");
    }
    const now = new Date();
    await tx.subscriptionPayment.update({
      where: { id: paymentId },
      data: { status: decision as "APPROVED" | "REJECTED", reviewedAt: now }
    });
    await tx.subscription.update({
      where: { id: payment.subscriptionId },
      data: decision === "APPROVED"
        ? { status: "ACTIVE", startsAt: now, endsAt: new Date(now.getTime() + 30 * 86400000) }
        : { status: "REJECTED" }
    });
    await tx.auditLog.create({ data: { userId: admin.id, action: `MANUAL_PAYMENT_${decision}`, target: paymentId } });
  });
  revalidatePath("/admin/payments");
  revalidatePath("/billing");
}
