import { prisma } from "@/lib/prisma";
import { reviewPayment } from "@/app/actions/admin";
import { money } from "@/lib/format";
export default async function Payments() {
 const payments=await prisma.subscriptionPayment.findMany({where:{status:"PENDING"},include:{business:true,subscription:{include:{plan:true}}},orderBy:{createdAt:"asc"}});
 return <><h1 className="text-3xl font-bold mb-6">Pending bank-transfer reviews</h1><div className="space-y-4">{payments.map(p=><section className="card" key={p.id}><div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-bold">{p.business.name}</h2><p className="muted text-sm">{p.subscription.plan.name} · {p.reference}</p><p className="font-bold mt-2">{money(p.amount)}</p>{p.note&&<p className="text-sm mt-2">Customer note: {p.note}</p>}</div><div className="flex items-start gap-2"><form action={reviewPayment}><input type="hidden" name="paymentId" value={p.id}/><input type="hidden" name="decision" value="REJECTED"/><button className="!bg-red-600">Reject</button></form><form action={reviewPayment}><input type="hidden" name="paymentId" value={p.id}/><input type="hidden" name="decision" value="APPROVED"/><button>Approve & activate</button></form></div></div></section>)}{!payments.length&&<div className="card muted">There are no pending payments.</div>}</div></>;
}
