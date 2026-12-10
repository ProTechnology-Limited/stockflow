import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";

export function nairaToKobo(amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Invalid payment amount.");
  return amount * 100;
}
function secret() {
  const value = process.env.PAYSTACK_SECRET_KEY;
  if (!value) throw new Error("PAYSTACK_SECRET_KEY is not configured.");
  return value;
}
export async function paystackRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json", ...(init?.headers || {}) },
    cache: "no-store",
  });
  const payload = await response.json();
  if (!response.ok || payload.status !== true) throw new Error(payload.message || "Paystack request failed.");
  return payload.data as T;
}
export function validPaystackSignature(body: string, signature: string | null) {
  if (!signature) return false;
  const expected = createHmac("sha512", secret()).update(body).digest("hex");
  const a = Buffer.from(expected, "hex"), b = Buffer.from(signature, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Activates once only after trusted provider-side verification. */
export async function activateVerifiedPaystackPayment(reference: string, amountKobo: number) {
  const payment = await prisma.subscriptionPayment.findUnique({ where: { reference } });
  if (!payment || payment.paymentMethod !== "PAYSTACK") throw new Error("Unknown Paystack payment reference.");
  if (amountKobo !== nairaToKobo(payment.amount)) throw new Error("Verified amount does not match invoice.");

  return prisma.$transaction(async tx => {
    const fresh = await tx.subscriptionPayment.findUnique({ where: { id: payment.id } });
    if (!fresh) throw new Error("Payment not found.");
    if (fresh.status === "APPROVED") return { alreadyProcessed: true };
    if (fresh.status !== "PENDING") throw new Error("Payment is not pending.");
    const now = new Date();
    await tx.subscriptionPayment.update({
      where: { id: fresh.id },
      data: { status: "APPROVED", reviewedAt: now, providerReference: reference },
    });
    await tx.subscription.update({
      where: { id: fresh.subscriptionId },
      data: { status: "ACTIVE", startsAt: now, endsAt: new Date(now.getTime() + 30 * 86400000) },
    });
    await tx.auditLog.create({
      data: { action: "PAYMENT_APPROVED_PAYSTACK", target: fresh.id, metadata: { reference, amountKobo } },
    });
    return { alreadyProcessed: false };
  });
}
export async function verifyPaystackReference(reference: string) {
  const data = await paystackRequest<{status:string; reference:string; amount:number; currency:string}>(
    `/transaction/verify/${encodeURIComponent(reference)}`
  );
  if (data.status !== "success" || data.reference !== reference) throw new Error("Paystack has not confirmed payment.");
  if (data.currency !== (process.env.PAYMENT_CURRENCY || "NGN")) throw new Error("Payment currency mismatch.");
  return activateVerifiedPaystackPayment(data.reference, data.amount);
}
