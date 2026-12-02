"use server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { requireUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

const productSchema = z.object({
  name: z.string().trim().min(2).max(120), sku: z.string().trim().min(1).max(50),
  category: z.string().max(80).optional(), costPrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0), quantity: z.coerce.number().int().min(0),
  reorderLevel: z.coerce.number().int().min(0)
});
export async function createProduct(formData: FormData) {
  const { businessId } = await requireBusiness();
  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error("Invalid product details.");
  const data = parsed.data;
  const current = await prisma.product.count({ where: { businessId, active: true } });
  const sub = await prisma.subscription.findFirst({ where: { businessId, status: { in: ["TRIAL", "ACTIVE"] }, endsAt: { gt: new Date() } }, include: { plan: true }, orderBy: { createdAt: "desc" } });
  if (!sub || current >= sub.plan.productLimit) throw new Error("Your subscription is inactive or has reached its product limit.");
  await prisma.$transaction(async tx => {
    const product = await tx.product.create({ data: { businessId, ...data } });
    if (data.quantity > 0) await tx.stockMovement.create({ data: { businessId, productId: product.id, type: "OPENING", quantity: data.quantity, note: "Opening stock" } });
  });
  revalidatePath("/products"); redirect("/products");
}
export async function createCustomer(formData: FormData) {
  const { businessId } = await requireBusiness();
  const name = String(formData.get("name") || "").trim();
  if (name.length < 2) throw new Error("Customer name is required.");
  await prisma.customer.create({ data: { businessId, name, email: String(formData.get("email") || "") || null, phone: String(formData.get("phone") || "") || null } });
  revalidatePath("/customers"); redirect("/customers");
}
export async function createSupplier(formData: FormData) {
  const { businessId } = await requireBusiness();
  const name = String(formData.get("name") || "").trim();
  if (name.length < 2) throw new Error("Supplier name is required.");
  await prisma.supplier.create({ data: { businessId, name, email: String(formData.get("email") || "") || null, phone: String(formData.get("phone") || "") || null } });
  revalidatePath("/suppliers"); redirect("/suppliers");
}
const saleSchema = z.object({ productId: z.string().min(1), quantity: z.coerce.number().int().positive(), customerId: z.string().optional(), paymentMethod: z.enum(["CASH","TRANSFER","POS","CREDIT"]) });
export async function createSale(formData: FormData) {
  const { businessId } = await requireBusiness();
  const parsed = saleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error("Invalid sale details.");
  const { productId, quantity, customerId, paymentMethod } = parsed.data;
  await prisma.$transaction(async tx => {
    const product = await tx.product.findFirst({ where: { id: productId, businessId, active: true } });
    if (!product) throw new Error("Product not found.");
    if (product.quantity < quantity) throw new Error("Insufficient stock.");
    if (customerId) {
      const customer = await tx.customer.findFirst({ where: { id: customerId, businessId } });
      if (!customer) throw new Error("Customer not found.");
    }
    const ref = `SF-${Date.now()}-${Math.floor(Math.random()*1000)}`;
    const total = Number(product.sellingPrice) * quantity;
    const costTotal = Number(product.costPrice) * quantity;
    await tx.sale.create({ data: {
      businessId, customerId: customerId || null, reference: ref, total, costTotal, paymentMethod,
      items: { create: { productId, quantity, unitPrice: product.sellingPrice, unitCost: product.costPrice, lineTotal: total } }
    }});
    await tx.product.update({ where: { id: product.id }, data: { quantity: { decrement: quantity } } });
    await tx.stockMovement.create({ data: { businessId, productId, type: "SALE", quantity: -quantity, note: ref } });
  });
  revalidatePath("/sales"); revalidatePath("/products"); redirect("/sales");
}
export async function signOut() {
  const { cookies } = await import("next/headers");
  cookies().delete("stockflow_session"); redirect("/login");
}
