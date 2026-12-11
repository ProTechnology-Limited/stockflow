import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { businessDate, money } from "@/lib/format";
export default async function Dashboard() {
  const { businessId, user } = await requireBusiness();
  const [products, sales, revenue, lowStock, business] = await Promise.all([
    prisma.product.count({ where: { businessId, active: true } }),
    prisma.sale.count({ where: { businessId } }),
    prisma.sale.aggregate({ where: { businessId }, _sum: { total: true } }),
    prisma.product.count({ where: { businessId, active: true, quantity: { lte: 5 } } }),
    prisma.business.findUnique({ where: { id: businessId } })
  ]);
  const recent = await prisma.sale.findMany({ where: { businessId }, orderBy: { createdAt: "desc" }, take: 5, include: { customer: true } });
  return <><div className="mb-7"><p className="muted text-sm">Workspace / Overview</p><h1 className="text-3xl font-bold mt-1">Good day, {user.name.split(" ")[0]}</h1><p className="muted">{business?.name} business overview</p></div>
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {[["Products",products],["Sales",sales],["Total revenue",money(Number(revenue._sum.total || 0),business?.currency)],["Low stock items",lowStock]].map(([label,value]) => <div className="card" key={String(label)}><p className="muted text-sm">{label}</p><p className="text-2xl font-bold mt-2">{value}</p></div>)}
    </div>
    <section className="card mt-6"><h2 className="font-bold text-lg mb-3">Recent sales</h2>{recent.length ? <table><thead><tr><th>Reference</th><th>Customer</th><th>Date</th><th>Total</th></tr></thead><tbody>{recent.map(s=><tr key={s.id}><td>{s.reference}</td><td>{s.customer?.name || "Walk-in"}</td><td>{businessDate(s.createdAt,business?.timezone)}</td><td>{money(Number(s.total),business?.currency)}</td></tr>)}</tbody></table> : <p className="muted py-5">No sales recorded yet. Add products and record your first sale.</p>}</section>
  </>;
}
