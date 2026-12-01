import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { requestPlan } from "@/app/actions/subscription";
import { money } from "@/lib/format";
export default async function Billing({searchParams}:{searchParams:{submitted?:string}}) {
  const {businessId}=await requireBusiness();
  const [plans,current,payments]=await Promise.all([
    prisma.plan.findMany({where:{active:true},orderBy:{monthlyPrice:"asc"}}),
    prisma.subscription.findFirst({where:{businessId},include:{plan:true},orderBy:{createdAt:"desc"}}),
    prisma.subscriptionPayment.findMany({where:{businessId},orderBy:{createdAt:"desc"},take:10})
  ]);
  return <><h1 className="text-3xl font-bold mb-2">Subscription & billing</h1><p className="muted mb-6">Choose a plan and submit your bank transfer for administrator verification.</p>{searchParams.submitted&&<div className="card mb-5 border-emerald-300">Your payment declaration was submitted. Your plan will activate after verification.</div>}<div className="card mb-5"><b>Current status:</b> {current?.status||"No subscription"} {current?.plan?.name&&` · ${current.plan.name}`}{current?.endsAt&&` · Ends ${current.endsAt.toLocaleDateString()}`}</div>
    <div className="grid md:grid-cols-3 gap-4">{plans.map(p=><div className="card" key={p.id}><h2 className="font-bold text-xl">{p.name}</h2><p className="text-2xl font-bold my-3">{money(p.monthlyPrice)}</p><p className="muted text-sm mb-4">{p.description}</p><p className="text-sm mb-4">{p.productLimit} products · {p.userLimit} users</p><form action={requestPlan} className="space-y-2"><input type="hidden" name="planId" value={p.id}/><input name="note" placeholder="Transfer reference (optional)"/><button className="w-full">Request this plan</button></form></div>)}</div>
    <section className="card mt-6"><h2 className="font-bold mb-3">Payment history</h2><table><thead><tr><th>Reference</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>{payments.map(p=><tr key={p.id}><td>{p.reference}</td><td>{money(p.amount)}</td><td>{p.status}</td><td>{p.createdAt.toLocaleDateString()}</td></tr>)}</tbody></table></section>
  </>;
}
