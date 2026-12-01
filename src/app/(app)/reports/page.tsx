import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { money } from "@/lib/format";
export default async function Reports() {
  const {businessId}=await requireBusiness();
  const [sales,products,business]=await Promise.all([
    prisma.sale.aggregate({where:{businessId},_sum:{total:true,costTotal:true},_count:true}),
    prisma.product.findMany({where:{businessId,active:true},select:{quantity:true,costPrice:true}}),
    prisma.business.findUnique({where:{id:businessId}})
  ]);
  const stockValue=products.reduce((a,p)=>a+p.quantity*Number(p.costPrice),0);
  const revenue=Number(sales._sum.total||0), cost=Number(sales._sum.costTotal||0);
  return <><h1 className="text-3xl font-bold mb-6">Business reports</h1><div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">{[["Sales count",sales._count],["Revenue",money(revenue,business?.currency)],["Gross profit",money(revenue-cost,business?.currency)],["Stock cost value",money(stockValue,business?.currency)]].map(([k,v])=><div className="card" key={String(k)}><p className="muted text-sm">{k}</p><p className="text-2xl font-bold mt-2">{v}</p></div>)}</div><p className="muted text-sm mt-5">Gross profit is calculated from recorded product cost at the time of sale. Figures exclude operating expenses, taxes and refunds.</p></>;
}
