import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { BUSINESS_TIMEZONES, CURRENCY_OPTIONS } from "@/lib/currencies";
import { updateBusinessCurrency } from "@/app/actions/settings";

export default async function Settings({ searchParams }: { searchParams: { updated?: string } }) {
  const { businessId, user } = await requireBusiness();
  const [business, sales, purchases, expenses] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id: businessId } }),
    prisma.sale.count({ where: { businessId } }),
    prisma.purchase.count({ where: { businessId } }),
    prisma.expense.count({ where: { businessId } })
  ]);
  const currencyLocked = sales + purchases + expenses > 0;
  return <section className="max-w-2xl">
    <h1 className="text-3xl font-bold mb-2">Business settings</h1>
    <p className="muted mb-6">Set the currency and timezone used for this workspace's transactions and reports.</p>
    {searchParams.updated && <p className="card mb-4 text-emerald-700">Business currency updated.</p>}
    {user.role === "OWNER" ? <form action={updateBusinessCurrency} className="card space-y-4">
      <label className="block text-sm">Business currency{currencyLocked ? <><input type="hidden" name="currency" value={business.currency}/><select defaultValue={business.currency} disabled>{CURRENCY_OPTIONS.map(currency=><option key={currency.code} value={currency.code}>{currency.code} — {currency.name}</option>)}</select></> : <select name="currency" defaultValue={business.currency}>{CURRENCY_OPTIONS.map(currency=><option key={currency.code} value={currency.code}>{currency.code} — {currency.name}</option>)}</select>}</label>
      <label className="block text-sm">Business timezone<select name="timezone" defaultValue={business.timezone}>{BUSINESS_TIMEZONES.map(timezone=><option key={timezone} value={timezone}>{timezone}</option>)}</select></label>
      <p className="muted text-sm">{currencyLocked ? "Currency is locked after financial activity to prevent mislabeling historical balances. Timezone remains editable." : "Choose the currency before recording transactions. Timezone controls business-day reporting."}</p>
      <button>Save currency</button>
    </form> : <div className="card">Current currency: <strong>{business.currency}</strong>. Ask a workspace owner to change it.</div>}
  </section>;
}
