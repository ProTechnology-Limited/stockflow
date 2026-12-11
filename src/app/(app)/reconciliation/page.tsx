import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { businessDate, money } from "@/lib/format";
import { CURRENCY_OPTIONS } from "@/lib/currencies";
import { CacheOfflineCatalog, QueuedForm } from "@/components/queued-form";

export default async function Reconciliation() {
  const { businessId } = await requireBusiness();
  const [sales, business] = await Promise.all([
    prisma.sale.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { customer: true, payments: { orderBy: { createdAt: "asc" } } }
    }),
    prisma.business.findUnique({ where: { id: businessId } })
  ]);
  const rows = sales.map(sale => {
    const paid = sale.payments.reduce((total, payment) => total + Number(payment.amount), 0);
    return { sale, paid, due: Math.max(0, Number(sale.total) - paid) };
  });
  const dueSales = rows.filter(row => row.due > 0);
  const collected = rows.reduce((total, row) => total + row.paid, 0);
  const outstanding = rows.reduce((total, row) => total + row.due, 0);
  const cachedSales = dueSales.map(({ sale, paid, due }) => ({
    id: sale.id,
    reference: sale.reference,
    total: sale.total.toString(),
    paid: paid.toFixed(2),
    due: due.toFixed(2),
    currency: business?.currency || "NGN"
  }));
  return <>
    <CacheOfflineCatalog catalog={{ businessId, sales: cachedSales, currency: business?.currency }} />
    <h1 className="text-3xl font-bold mb-2">Payment reconciliation</h1>
    <p className="muted mb-6">Compare recorded sales with payments received. Foreign-currency payments require the exchange rate used for this receipt.</p>
    <div className="grid sm:grid-cols-2 gap-4 mb-5">
      <div className="card"><p className="muted text-sm">Payments received (latest 200 sales)</p><p className="text-2xl font-bold mt-2">{money(collected, business?.currency)}</p></div>
      <div className="card"><p className="muted text-sm">Outstanding (latest 200 sales)</p><p className="text-2xl font-bold mt-2">{money(outstanding, business?.currency)}</p></div>
    </div>
    <div className="grid lg:grid-cols-[1fr_360px] gap-5">
      <section className="card overflow-x-auto">
        <h2 className="font-bold mb-3">Recorded sales and receipts</h2>
        <table><thead><tr><th>Sale</th><th>Customer</th><th>Recorded total</th><th>Receipts</th><th>Received</th><th>Outstanding</th></tr></thead><tbody>
          {rows.map(({ sale, paid, due }) => <tr key={sale.id}>
            <td>{sale.reference}</td><td>{sale.customer?.name || "Walk-in"}</td><td>{money(Number(sale.total), business?.currency)}</td>
            <td>{sale.payments.length ? sale.payments.map(payment => <p className="text-xs mb-1" key={payment.id}>{businessDate(payment.createdAt, business?.timezone)} · {money(Number(payment.receivedAmount), payment.currency)} · {payment.paymentMethod}{payment.reference ? ` · ${payment.reference}` : ""}{payment.exchangeRate.toNumber() !== 1 ? ` · rate ${payment.exchangeRate.toString()}` : ""}</p>) : "—"}</td>
            <td>{money(paid, business?.currency)}</td><td>{money(due, business?.currency)}</td>
          </tr>)}
        </tbody></table>
        {!rows.length && <p className="muted py-5">No sales to reconcile.</p>}
      </section>
      <QueuedForm type="payment" businessId={businessId} submitLabel="Record payment">
        <h2 className="font-bold">Record a receipt</h2>
        <label className="text-sm">Outstanding sale<select name="saleId" required defaultValue=""><option value="" disabled>Select a sale</option>{dueSales.map(({ sale, due }) => <option key={sale.id} value={sale.id}>{sale.reference} · due {money(due, business?.currency)}</option>)}</select></label>
        <label className="text-sm">Amount received<input name="receivedAmount" type="number" min="0.01" step="0.01" required /></label>
        <label className="text-sm">Received currency<select name="currency" defaultValue={business?.currency || "NGN"}>{CURRENCY_OPTIONS.map(currency => <option key={currency.code} value={currency.code}>{currency.code} — {currency.name}</option>)}</select></label>
        <label className="text-sm">Exchange rate to {business?.currency}<input name="exchangeRate" type="number" min="0.00000001" step="0.00000001" defaultValue="1" required /></label>
        <label className="text-sm">Payment method<select name="paymentMethod"><option value="CASH">Cash</option><option value="TRANSFER">Transfer</option><option value="POS">POS</option><option value="OTHER">Other</option></select></label>
        <label className="text-sm">Reference (optional)<input name="reference" maxLength={120} /></label>
      </QueuedForm>
    </div>
    <p className="muted text-xs mt-4">Currency conversion is recorded using the rate entered at receipt time. The summary includes the latest 200 sales.</p>
  </>;
}
