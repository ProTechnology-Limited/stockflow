import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { businessDate, money } from "@/lib/format";
import { CacheOfflineCatalog, QueuedForm } from "@/components/queued-form";

export default async function Expenses() {
  const { businessId } = await requireBusiness();
  const [expenses, business] = await Promise.all([
    prisma.expense.findMany({ where: { businessId }, orderBy: { incurredAt: "desc" }, take: 100 }),
    prisma.business.findUnique({ where: { id: businessId } })
  ]);
  return <>
    <CacheOfflineCatalog catalog={{ businessId, currency: business?.currency }} />
    <h1 className="text-3xl font-bold mb-6">Expenses</h1>
    <div className="grid lg:grid-cols-[1fr_340px] gap-5">
      <section className="card overflow-x-auto">
        <h2 className="font-bold mb-3">Recent expenses</h2>
        <table><thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th></tr></thead><tbody>
          {expenses.map(expense => <tr key={expense.id}><td>{businessDate(expense.incurredAt, business?.timezone)}</td><td>{expense.category}</td><td>{expense.description || "—"}</td><td>{money(Number(expense.amount), business?.currency)}</td></tr>)}
        </tbody></table>
        {!expenses.length && <p className="muted py-5">No expenses recorded.</p>}
      </section>
      <QueuedForm type="expense" businessId={businessId} submitLabel="Record expense">
        <h2 className="font-bold">Add an expense</h2>
        <label className="text-sm">Category<input name="category" placeholder="Rent, utilities, transport..." minLength={2} maxLength={60} required /></label>
        <label className="text-sm">Amount ({business?.currency})<input name="amount" type="number" min="0.01" step="0.01" required /></label>
        <label className="text-sm">Description (optional)<input name="description" maxLength={300} /></label>
      </QueuedForm>
    </div>
  </>;
}
