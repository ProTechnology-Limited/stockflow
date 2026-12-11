import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { businessDate, money } from "@/lib/format";
import { QueuedForm, CacheOfflineCatalog } from "@/components/queued-form";
export default async function Sales() {
  const { businessId } = await requireBusiness();
  const [sales,products,customers,business] = await Promise.all([
    prisma.sale.findMany({where:{businessId},orderBy:{createdAt:"desc"},take:100,include:{customer:true,payments:true}}),
    prisma.product.findMany({where:{businessId,active:true},orderBy:{name:"asc"}}),
    prisma.customer.findMany({where:{businessId},orderBy:{name:"asc"}}),
    prisma.business.findUnique({where:{id:businessId}})
  ]);
  const cachedProducts=products.map(product=>({id:product.id,name:product.name,quantity:product.quantity,reorderLevel:product.reorderLevel,sellingPrice:product.sellingPrice.toString(),costPrice:product.costPrice.toString()}));
  const cachedCustomers=customers.map(customer=>({id:customer.id,name:customer.name}));
  return <>
    <CacheOfflineCatalog catalog={{businessId,products:cachedProducts,customers:cachedCustomers,currency:business?.currency}}/>
    <h1 className="text-3xl font-bold mb-6">Sales</h1>
    <div className="grid lg:grid-cols-[1fr_330px] gap-5">
      <section className="card overflow-x-auto"><h2 className="font-bold mb-3">Sales history</h2><table><thead><tr><th>Reference</th><th>Customer</th><th>Date</th><th>Total</th><th>Received</th><th>Due</th></tr></thead><tbody>{sales.map(s=>{const paid=s.payments.reduce((sum,payment)=>sum+Number(payment.amount),0);return <tr key={s.id}><td>{s.reference}</td><td>{s.customer?.name||"Walk-in"}</td><td>{businessDate(s.createdAt,business?.timezone)}</td><td>{money(Number(s.total),business?.currency)}</td><td>{money(paid,business?.currency)}</td><td>{money(Math.max(0,Number(s.total)-paid),business?.currency)}</td></tr>})}</tbody></table>{!sales.length&&<p className="muted py-5">No sales yet.</p>}</section>
      <QueuedForm type="sale" businessId={businessId} submitLabel="Save sale">
        <h2 className="font-bold">Record a sale</h2>
        <label className="text-sm">Product<select name="productId" required defaultValue=""><option value="" disabled>Select product</option>{products.map(p=><option key={p.id} value={p.id} disabled={p.quantity<1}>{p.name} ({p.quantity} available)</option>)}</select></label>
        <label className="text-sm">Quantity<input name="quantity" type="number" min="1" defaultValue="1" required/></label>
        <label className="text-sm">Customer<select name="customerId" defaultValue=""><option value="">Walk-in customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="text-sm">Payment method<select name="paymentMethod"><option value="CASH">Cash</option><option value="TRANSFER">Transfer</option><option value="POS">POS</option><option value="CREDIT">Credit</option></select></label>
        <label className="text-sm">Amount received<input name="amountReceived" type="number" min="0" step="0.01" placeholder="Leave blank to record full payment"/></label>
      </QueuedForm>
    </div>
  </>;
}
