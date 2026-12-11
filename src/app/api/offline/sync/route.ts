import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { isSupportedCurrency, SUPPORTED_CURRENCY_CODES } from "@/lib/currencies";
import { prisma } from "@/lib/prisma";

const operationSchema = z.object({
  id: z.string().uuid(),
  businessId: z.string().min(1),
  type: z.enum(["sale", "purchase", "customer", "payment", "expense"]),
  createdAt: z.string().datetime(),
  payload: z.record(z.string())
});
const optionalText = z.preprocess(value => typeof value === "string" && !value.trim() ? undefined : value, z.string().trim().optional());
const optionalNumber = z.preprocess(value => value === "" || value === undefined ? undefined : value, z.coerce.number().finite().nonnegative().optional());
const saleSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().positive(),
  customerId: optionalText,
  paymentMethod: z.enum(["CASH", "TRANSFER", "POS", "CREDIT"]),
  amountReceived: optionalNumber
});
const purchaseSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().positive(),
  supplierId: optionalText,
  unitCost: z.coerce.number().finite().nonnegative(),
  notes: optionalText
});
const customerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.preprocess(value => value === "" ? undefined : value, z.string().trim().email().max(190).optional()),
  phone: optionalText
});
const paymentSchema = z.object({
  saleId: z.string().min(1),
  receivedAmount: z.coerce.number().finite().positive(),
  currency: z.enum(SUPPORTED_CURRENCY_CODES).optional(),
  exchangeRate: z.preprocess(value => value === "" || value === undefined ? 1 : value, z.coerce.number().finite().positive()),
  paymentMethod: z.enum(["CASH", "TRANSFER", "POS", "OTHER"]),
  reference: optionalText
});
const expenseSchema = z.object({
  category: z.string().trim().min(2).max(60),
  amount: z.coerce.number().finite().positive(),
  description: optionalText
});

class OperationConflict extends Error {}

function reference(prefix: string, operationId: string) {
  return `${prefix}-${operationId.replace(/-/g, "").slice(0, 20).toUpperCase()}`;
}

async function applyOperation(tx: Prisma.TransactionClient, businessId: string, type: z.infer<typeof operationSchema>["type"], raw: Record<string, string>, operationId: string, createdAt: Date) {
  const business = await tx.business.findUnique({ where: { id: businessId }, select: { currency: true } });
  if (!business) throw new OperationConflict("The business workspace no longer exists.");

  if (type === "sale") {
    const parsed = saleSchema.safeParse(raw);
    if (!parsed.success) throw new Error("Sale details are invalid.");
    const input = parsed.data;
    const product = await tx.product.findFirst({ where: { id: input.productId, businessId, active: true } });
    if (!product) throw new OperationConflict("The selected product is no longer available in this business.");
    if (input.customerId) {
      const customer = await tx.customer.findFirst({ where: { id: input.customerId, businessId } });
      if (!customer) throw new OperationConflict("The selected customer is no longer available.");
    }
    const stock = await tx.product.updateMany({
      where: { id: product.id, businessId, active: true, quantity: { gte: input.quantity } },
      data: { quantity: { decrement: input.quantity } }
    });
    if (stock.count !== 1) throw new OperationConflict(`Stock changed before this sale could sync. ${product.name} has insufficient stock.`);
    const total = new Prisma.Decimal(product.sellingPrice).mul(input.quantity).toDecimalPlaces(2);
    const costTotal = new Prisma.Decimal(product.costPrice).mul(input.quantity).toDecimalPlaces(2);
    const received = input.amountReceived ?? (input.paymentMethod === "CREDIT" ? 0 : total.toNumber());
    if (received > total.toNumber()) throw new Error("Amount received cannot exceed the sale total.");
    const ref = reference("SF", operationId);
    const sale = await tx.sale.create({
      data: {
        businessId,
        customerId: input.customerId || null,
        reference: ref,
        total,
        costTotal,
        paymentMethod: input.paymentMethod,
        createdAt,
        items: { create: { productId: product.id, quantity: input.quantity, unitPrice: product.sellingPrice, unitCost: product.costPrice, lineTotal: total } }
      }
    });
    if (received > 0) await tx.salePayment.create({
      data: { businessId, saleId: sale.id, amount: received, receivedAmount: received, currency: business.currency, exchangeRate: 1, paymentMethod: input.paymentMethod, createdAt }
    });
    await tx.stockMovement.create({ data: { businessId, productId: product.id, type: "SALE", quantity: -input.quantity, note: ref, createdAt } });
    return sale.id;
  }

  if (type === "purchase") {
    const parsed = purchaseSchema.safeParse(raw);
    if (!parsed.success) throw new Error("Purchase details are invalid.");
    const input = parsed.data;
    const product = await tx.product.findFirst({ where: { id: input.productId, businessId, active: true } });
    if (!product) throw new OperationConflict("The selected product is no longer available in this business.");
    if (input.supplierId && !await tx.supplier.findFirst({ where: { id: input.supplierId, businessId } })) {
      throw new OperationConflict("The selected supplier is no longer available.");
    }
    const unitCost = new Prisma.Decimal(input.unitCost).toDecimalPlaces(2);
    const lineTotal = unitCost.mul(input.quantity).toDecimalPlaces(2);
    const purchaseRef = reference("PO", operationId);
    const purchase = await tx.purchase.create({
      data: {
        businessId,
        supplierId: input.supplierId || null,
        reference: purchaseRef,
        total: lineTotal,
        notes: input.notes,
        createdAt,
        items: { create: { productId: product.id, quantity: input.quantity, unitCost, lineTotal } }
      }
    });
    const currentQuantity = product.quantity;
    const nextQuantity = currentQuantity + input.quantity;
    const averageCost = currentQuantity === 0
      ? unitCost
      : new Prisma.Decimal(product.costPrice).mul(currentQuantity).add(lineTotal).div(nextQuantity).toDecimalPlaces(2);
    await tx.product.update({ where: { id: product.id }, data: { quantity: { increment: input.quantity }, costPrice: averageCost } });
    await tx.stockMovement.create({ data: { businessId, productId: product.id, type: "PURCHASE", quantity: input.quantity, note: purchaseRef, createdAt } });
    return purchase.id;
  }

  if (type === "customer") {
    const parsed = customerSchema.safeParse(raw);
    if (!parsed.success) throw new Error("Customer details are invalid.");
    const customer = await tx.customer.create({ data: { businessId, ...parsed.data, createdAt } });
    return customer.id;
  }

  if (type === "expense") {
    const parsed = expenseSchema.safeParse(raw);
    if (!parsed.success) throw new Error("Expense details are invalid.");
    const expense = await tx.expense.create({
      data: { businessId, ...parsed.data, incurredAt: createdAt, createdAt }
    });
    return expense.id;
  }

  const parsed = paymentSchema.safeParse(raw);
  if (!parsed.success) throw new Error("Payment details are invalid.");
  const input = parsed.data;
  const sale = await tx.sale.findFirst({ where: { id: input.saleId, businessId } });
  if (!sale) throw new OperationConflict("The sale could not be found in this business.");
  const currency = input.currency || business.currency;
  if (!isSupportedCurrency(currency)) throw new Error("Payment currency is not supported.");
  if (currency === business.currency && input.exchangeRate !== 1) throw new Error("Exchange rate must be 1 when the receipt uses the business currency.");
  const amount = new Prisma.Decimal(input.receivedAmount).mul(input.exchangeRate).toDecimalPlaces(2);
  const paid = await tx.salePayment.aggregate({ where: { saleId: sale.id, businessId }, _sum: { amount: true } });
  const remaining = new Prisma.Decimal(sale.total).minus(paid._sum.amount || 0);
  if (amount.greaterThan(remaining)) throw new OperationConflict("This payment exceeds the sale's remaining balance.");
  const payment = await tx.salePayment.create({
    data: {
      businessId,
      saleId: sale.id,
      amount,
      receivedAmount: input.receivedAmount,
      currency,
      exchangeRate: input.exchangeRate,
      paymentMethod: input.paymentMethod,
      reference: input.reference || null,
      createdAt
    }
  });
  return payment.id;
}

export async function POST(request: Request) {
  const user = await requireUser().catch(error => {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return null;
    throw error;
  });
  if (!user) return NextResponse.json({ error: "Sign in again to synchronize queued changes." }, { status: 401 });
  if (!user.businessId) return NextResponse.json({ error: "This account has no business workspace." }, { status: 403 });
  const businessId = user.businessId;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = operationSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Offline operation has an invalid shape." }, { status: 400 });
  const { id, businessId: requestedBusinessId, type, payload, createdAt: clientCreatedAt } = parsed.data;
  if (requestedBusinessId !== businessId) return NextResponse.json({ error: "This queued operation belongs to a different business workspace." }, { status: 403 });
  const createdAt = new Date(clientCreatedAt);

  const existing = await prisma.offlineOperation.findUnique({ where: { businessId_clientId: { businessId, clientId: id } } });
  if (existing) {
    if (existing.operationType !== type) return NextResponse.json({ error: "Operation ID has already been used for a different operation." }, { status: 409 });
    return NextResponse.json({ ok: true, duplicate: true, resultId: existing.resultId });
  }

  try {
    const resultId = await prisma.$transaction(async tx => {
      const ledger = await tx.offlineOperation.create({
        data: { businessId, clientId: id, operationType: type, resultId: "processing", createdAt }
      });
      const result = await applyOperation(tx, businessId, type, payload, id, createdAt);
      await tx.offlineOperation.update({ where: { id: ledger.id }, data: { resultId: result } });
      return result;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ ok: true, resultId });
  } catch (error) {
    if (error instanceof OperationConflict) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof Error && error.message.endsWith("details are invalid.")) return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = await prisma.offlineOperation.findUnique({ where: { businessId_clientId: { businessId, clientId: id } } });
      if (duplicate?.operationType === type) return NextResponse.json({ ok: true, duplicate: true, resultId: duplicate.resultId });
      return NextResponse.json({ error: "This operation conflicts with an existing transaction; refresh and retry." }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Inventory or payment balances changed during synchronization. Retry this operation." }, { status: 409 });
    }
    console.error("Offline operation synchronization failed.", error);
    return NextResponse.json({ error: "Could not synchronize this operation. It remains saved on this device." }, { status: 500 });
  }
}
