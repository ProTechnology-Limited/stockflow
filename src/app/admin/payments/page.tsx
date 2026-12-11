import { prisma } from "@/lib/prisma";
import { reviewPayment } from "@/app/actions/admin";
import { money } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Payments() {
  const payments = await prisma.subscriptionPayment.findMany({
    where: { status: "PENDING" },
    include: { business: true, subscription: { include: { plan: true } } },
    orderBy: { createdAt: "asc" },
  });
  return <>
    <h1 className="text-3xl font-bold mb-2">Payment verification</h1>
    <p className="muted mb-6">Check manual transfers against the bank statement. Paystack payments are verified by the server.</p>
    <div className="space-y-4">
      {payments.map(p => <section className="card" key={p.id}>
        <div className="flex flex-wrap justify-between gap-4">
          <div>
            <h2 className="font-bold">{p.business.name}</h2>
            <p className="muted text-sm">{p.subscription.plan.name} · {p.reference}</p>
            <p className="font-bold mt-2">{money(p.amount)}</p>
            <p className="text-sm mt-1">Method: {p.paymentMethod}</p>
            <p className="text-sm mt-1">Customer declaration: {p.customerConfirmedAt ? p.customerConfirmedAt.toLocaleString() : "Not submitted"}</p>
            {p.note && <p className="text-sm mt-2">Note: {p.note}</p>}
          </div>
          {p.paymentMethod === "MANUAL_BANK_TRANSFER" && p.customerConfirmedAt && <div className="flex gap-2 items-start">
            <form action={reviewPayment}><input type="hidden" name="paymentId" value={p.id}/><input type="hidden" name="decision" value="REJECTED"/><button className="!bg-red-600">Reject</button></form>
            <form action={reviewPayment}><input type="hidden" name="paymentId" value={p.id}/><input type="hidden" name="decision" value="APPROVED"/><button>Approve & activate</button></form>
          </div>}
          {p.paymentMethod === "PAYSTACK" && <p className="text-sm text-amber-700">Awaiting provider verification. Do not manually approve.</p>}
        </div>
      </section>)}
      {!payments.length && <div className="card muted">There are no pending payments.</div>}
    </div>
  </>;
}
