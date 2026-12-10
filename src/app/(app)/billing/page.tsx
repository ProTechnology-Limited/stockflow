import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { requestPlan, confirmManualTransfer } from "@/app/actions/subscription";
import { money } from "@/lib/format";

export default async function Billing({searchParams}:{searchParams:{payment?:string;declared?:string;payment_success?:string;payment_pending?:string;payment_error?:string}}) {
  const {businessId}=await requireBusiness();
  const [plans,current,payments]=await Promise.all([
    prisma.plan.findMany({where:{active:true},orderBy:{monthlyPrice:"asc"}}),
    prisma.subscription.findFirst({where:{businessId},include:{plan:true},orderBy:{createdAt:"desc"}}),
    prisma.subscriptionPayment.findMany({where:{businessId},include:{subscription:{include:{plan:true}}},orderBy:{createdAt:"desc"},take:10})
  ]);
  const selected=payments.find(p=>p.reference===searchParams.payment);
  return <>
    <h1 className="text-3xl font-bold mb-2">Subscription & billing</h1>
    <p className="muted mb-6">Choose a plan and pay by bank transfer or Paystack.</p>
    {searchParams.declared && <div className="card mb-4">Declaration received. Your plan remains pending until an administrator confirms the bank credit.</div>}
    {searchParams.payment_success && <div className="card mb-4">Paystack has verified your payment and your subscription should now be active.</div>}
    {searchParams.payment_pending && <div className="card mb-4">We could not confirm the payment yet. Check your payment history or contact support; do not pay twice until its status is clear.</div>}
    {searchParams.payment_error && <div className="card mb-4">Payment reference was missing. Please contact support before retrying.</div>}
    <div className="card mb-5"><b>Current status:</b> {current?.status||"No subscription"} {current?.plan?.name&&` · ${current.plan.name}`} {current?.endsAt&&` · Ends ${current.endsAt.toLocaleDateString()}`}</div>

    {selected && <section className="card mb-6 border-emerald-300">
      <h2 className="text-xl font-bold mb-3">Bank transfer instructions</h2>
      <p className="muted mb-4">Transfer the exact amount. Use the reference as narration if your bank supports it.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <div><span className="muted text-sm">Bank</span><p className="font-semibold">{process.env.BANK_NAME||"Bank details not configured"}</p></div>
        <div><span className="muted text-sm">Account name</span><p className="font-semibold">{process.env.BANK_ACCOUNT_NAME||"Configure BANK_ACCOUNT_NAME"}</p></div>
        <div><span className="muted text-sm">Account number</span><p className="font-semibold text-xl">{process.env.BANK_ACCOUNT_NUMBER||"Configure BANK_ACCOUNT_NUMBER"}</p></div>
        <div><span className="muted text-sm">Amount</span><p className="font-semibold text-xl">{money(selected.amount)}</p></div>
        <div className="sm:col-span-2"><span className="muted text-sm">Payment reference</span><p className="font-semibold">{selected.reference}</p></div>
      </div>
      <p className="text-sm muted mt-4">Direct transfers to this static account are not automatically detected. An administrator must verify the credit.</p>
      {selected.status==="PENDING"&&!selected.customerConfirmedAt&&<form action={confirmManualTransfer} className="mt-4">
        <input type="hidden" name="paymentId" value={selected.id}/><button>I've completed payment</button>
      </form>}
      {selected.customerConfirmedAt&&<p className="mt-4 font-semibold text-amber-700">Payment declared — awaiting administrator verification.</p>}
    </section>}

    <div className="grid md:grid-cols-3 gap-4">
      {plans.map(p=><div className="card" key={p.id}>
        <h2 className="font-bold text-xl">{p.name}</h2><p className="text-2xl font-bold my-3">{money(p.monthlyPrice)}</p>
        <p className="muted text-sm mb-4">{p.description}</p><p className="text-sm mb-4">{p.productLimit} products · {p.userLimit} users</p>
        <form action={requestPlan} className="space-y-2"><input type="hidden" name="planId" value={p.id}/><input name="note" placeholder="Optional transfer note"/><button className="w-full">Pay by bank transfer</button></form>
        <form action="/api/payments/paystack/initialize" method="post" className="mt-3"><input type="hidden" name="planId" value={p.id}/><button className="w-full !bg-slate-800">Pay automatically with Paystack</button></form>
      </div>)}
    </div>
    <section className="card mt-6"><h2 className="font-bold mb-3">Payment history</h2><div className="overflow-x-auto"><table>
      <thead><tr><th>Reference</th><th>Plan</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr></thead>
      <tbody>{payments.map(p=><tr key={p.id}><td>{p.reference}</td><td>{p.subscription.plan.name}</td><td>{money(p.amount)}</td><td>{p.paymentMethod}</td><td>{p.status==="PENDING"&&p.customerConfirmedAt?"AWAITING ADMIN":p.status}</td><td>{p.createdAt.toLocaleDateString()}</td></tr>)}</tbody>
    </table></div></section>
  </>;
}
