"use client";
import { useEffect, useState } from "react";
import { readCachedCatalog, listQueuedOperations, type CachedCatalog } from "@/lib/offline-queue";
import { QueuedForm } from "@/components/queued-form";
import { CURRENCY_OPTIONS } from "@/lib/currencies";

export function OfflineWorkspace() {
  const [catalog, setCatalog] = useState<CachedCatalog | null>(null);
  const [pendingSales, setPendingSales] = useState<Record<string, number>>({});

  useEffect(() => {
    Promise.all([readCachedCatalog(), listQueuedOperations()]).then(([saved, queued]) => {
      setCatalog(saved);
      setPendingSales(queued.filter(operation => operation.type === "sale" || operation.type === "purchase").reduce<Record<string, number>>((totals, operation) => {
        const productId = operation.payload.productId;
        const quantity = Number(operation.payload.quantity) || 0;
        if (productId) totals[productId] = (totals[productId] || 0) + (operation.type === "sale" ? -quantity : quantity);
        return totals;
      }, {}));
    }).catch(error => console.error("Could not load offline workspace data.", error));
  }, []);

  if (!catalog) return <p className="card">Loading saved workspace data...</p>;
  if (!catalog.businessId) return <p className="card">No signed-in workspace data is saved on this device. Connect to the internet, sign in, and open the workspace once to prepare offline access.</p>;
  const products = catalog.products || [];
  const customers = catalog.customers || [];
  const suppliers = catalog.suppliers || [];
  const unpaidSales = (catalog.sales || []).filter(sale => Number(sale.due) > 0);

  return <div className="grid lg:grid-cols-2 gap-5">
    <QueuedForm type="sale" businessId={catalog.businessId || ""} submitLabel="Save sale offline">
      <h2 className="font-bold">Record a sale</h2>
      <label className="text-sm">Product<select name="productId" required defaultValue=""><option value="" disabled>Select saved product</option>{products.map(product=><option key={product.id} value={product.id}>{product.name} ({Math.max(0,product.quantity-(pendingSales[product.id]||0))} available)</option>)}</select></label>
      <label className="text-sm">Quantity<input name="quantity" type="number" min="1" defaultValue="1" required/></label>
      <label className="text-sm">Customer<select name="customerId" defaultValue=""><option value="">Walk-in customer</option>{customers.map(customer=><option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label>
      <label className="text-sm">Payment method<select name="paymentMethod" defaultValue="CASH"><option value="CASH">Cash</option><option value="TRANSFER">Transfer</option><option value="POS">POS</option><option value="CREDIT">Credit</option></select></label>
      <label className="text-sm">Amount received (optional; leave blank for full payment)<input name="amountReceived" type="number" min="0" step="0.01"/></label>
    </QueuedForm>

    <QueuedForm type="purchase" businessId={catalog.businessId || ""} submitLabel="Save purchase offline">
      <h2 className="font-bold">Record a purchase</h2>
      <label className="text-sm">Product<select name="productId" required defaultValue=""><option value="" disabled>Select saved product</option>{products.map(product=><option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
      <label className="text-sm">Quantity<input name="quantity" type="number" min="1" defaultValue="1" required/></label>
      <label className="text-sm">Unit cost ({catalog.currency || "business currency"})<input name="unitCost" type="number" min="0" step="0.01" required/></label>
      <label className="text-sm">Supplier<select name="supplierId" defaultValue=""><option value="">No supplier</option>{suppliers.map(supplier=><option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></label>
      <label className="text-sm">Notes<input name="notes" maxLength={500}/></label>
    </QueuedForm>

    <QueuedForm type="customer" businessId={catalog.businessId || ""} submitLabel="Save customer offline">
      <h2 className="font-bold">Add a customer</h2>
      <label className="text-sm">Name<input name="name" minLength={2} maxLength={120} required/></label>
      <label className="text-sm">Email<input name="email" type="email"/></label>
      <label className="text-sm">Phone<input name="phone"/></label>
    </QueuedForm>

    <QueuedForm type="expense" businessId={catalog.businessId || ""} submitLabel="Save expense offline">
      <h2 className="font-bold">Record an expense</h2>
      <label className="text-sm">Category<input name="category" placeholder="Rent, utilities, transport..." minLength={2} maxLength={60} required/></label>
      <label className="text-sm">Amount ({catalog.currency || "NGN"})<input name="amount" type="number" min="0.01" step="0.01" required/></label>
      <label className="text-sm">Description (optional)<input name="description" maxLength={300}/></label>
    </QueuedForm>

    <QueuedForm type="payment" businessId={catalog.businessId || ""} submitLabel="Save payment offline">
      <h2 className="font-bold">Record a customer payment</h2>
      <label className="text-sm">Unpaid sale<select name="saleId" required defaultValue=""><option value="" disabled>Select cached sale</option>{unpaidSales.map(sale=><option key={sale.id} value={sale.id}>{sale.reference} · due {sale.due} {sale.currency}</option>)}</select></label>
      <label className="text-sm">Amount received<input name="receivedAmount" type="number" min="0.01" step="0.01" required/></label>
      <label className="text-sm">Received currency<select name="currency" defaultValue={catalog.currency || "NGN"}>{CURRENCY_OPTIONS.map(currency=><option key={currency.code} value={currency.code}>{currency.code}{currency.code===catalog.currency?" (business currency)":` — ${currency.name}`}</option>)}</select></label>
      <label className="text-sm">Exchange rate to business currency<input name="exchangeRate" type="number" min="0.00000001" step="0.00000001" defaultValue="1" required/></label>
      <label className="text-sm">Payment method<select name="paymentMethod"><option value="CASH">Cash</option><option value="TRANSFER">Transfer</option><option value="POS">POS</option><option value="OTHER">Other</option></select></label>
      <label className="text-sm">Reference (optional)<input name="reference" maxLength={120}/></label>
    </QueuedForm>

    {!products.length && <p className="card muted lg:col-span-2">Product data has not been saved on this device yet. Connect to the internet and visit Products, Sales and Purchases once to cache your workspace data.</p>}
  </div>;
}
