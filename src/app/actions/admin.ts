"use server";
import { prisma } from "@/lib/prisma";
import { requirePlatformAdmin } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export async function reviewPayment(formData: FormData) {
  const admin = await requirePlatformAdmin();
  const paymentId = String(formData.get("paymentId") || "");
  const decision = String(formData.get("decision") || "");
  if (!["APPROVED","REJECTED"].includes(decision)) throw new Error("Invalid review decision.");
  await prisma.$transaction(async tx => {
    const payment = await tx.subscriptionPayment.findUnique({ where: { id: paymentId }, include: { subscription: true } });
    if (!payment || payment.status !== "PENDING") throw new Error("Payment is no longer pending.");
    await tx.subscriptionPayment.update({ where: { id: paymentId }, data: { status: decision as "APPROVED" | "REJECTED", reviewedAt: new Date() } });
    if (decision === "APPROVED") {
      const startsAt = new Date();
      const endsAt = new Date(startsAt.getTime() + 30 * 86400000);
      await tx.subscription.update({ where: { id: payment.subscriptionId }, data: { status: "ACTIVE", startsAt, endsAt } });
    } else {
      await tx.subscription.update({ where: { id: payment.subscriptionId }, data: { status: "REJECTED" } });
    }
    await tx.auditLog.create({ data: { userId: admin.id, action: `PAYMENT_${decision}`, target: paymentId } });
  });
  revalidatePath("/admin/payments");
}
