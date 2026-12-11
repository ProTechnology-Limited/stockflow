import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { businessDate, money } from "@/lib/format";
import { CacheOfflineCatalog, QueuedForm } from "@/components/queued-form";

export default async function Purchases() {
  const { businessId } = await requireBusiness();
  const [purchases, products, suppliers, business] = await Promise.all([
    prisma.purchase.findMany({ where: { businessId }, orderBy: { createdAt: "desc" }, take: 100, include: { supplier: true, items: { include: { product: true } } } }),
    prisma.product.findMany({ where: { businessId, active: true }, orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ where: { businessId }, orderBy: { name: "asc" } }),
    prisma.business.findUnique({ where: { id: businessId } })
  ]);
  const catalogProducts = products.map(product => ({
    id: product.id,
    name: product.name,
    quantity: product.quantity,
    reorderLevel: product.reorderLevel,
    sellingPrice: product.sellingPrice.toString(),
    costPrice: product.costPrice.toString()
  }));
  return <>
    <CacheOfflineCatalog catalog={{ businessId, products: catalogProducts, suppliers: suppliers.map(supplier => ({ id: supplier.id, name: supplier.name })), currency: business?.currency }} />
    <h1 className="text-3xl font-bold mb-6">Purchases & stock intake</h1>
    <div className="grid lg:grid-cols-[1fr_340px] gap-5">
      <section className="card overflow-x-auto">
        <h2 className="font-bold mb-3">Purchase history</h2>
        <table><thead><tr><th>Reference</th><th>Supplier</th><th>Product</th><th>Quantity</th><th>Total</th><th>Date</th></tr></thead><tbody>
          {purchases.map(purchase => purchase.items.map(item => <tr key={item.id}>
            <td>{purchase.reference}</td><td>{purchase.supplier?.name || "Unspecified"}</td><td>{item.product.name}</td><td>{item.quantity}</td><td>{money(Number(item.lineTotal), business?.currency)}</td><td>{businessDate(purchase.createdAt, business?.timezone)}</td>
          </tr>))}
        </tbody></table>
        {!purchases.length && <p className="muted py-5">No purchases have been recorded.</p>}
      </section>
      <QueuedForm type="purchase" businessId={businessId} submitLabel="Record purchase">
        <h2 className="font-bold">Receive stock</h2>
        <label className="text-sm">Product<select name="productId" required defaultValue=""><option value="" disabled>Select product</option>{products.map(product => <option key={product.id} value={product.id}>{product.name} ({product.quantity} in stock)</option>)}</select></label>
        <label className="text-sm">Quantity<input name="quantity" type="number" min="1" defaultValue="1" required /></label>
        <label className="text-sm">Unit cost ({business?.currency})<input name="unitCost" type="number" min="0" step="0.01" required /></label>
        <label className="text-sm">Supplier<select name="supplierId" defaultValue=""><option value="">Unspecified</option>{suppliers.map(supplier => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></label>
        <label className="text-sm">Notes<input name="notes" maxLength={500} /></label>
      </QueuedForm>
    </div>
  </>;
}
