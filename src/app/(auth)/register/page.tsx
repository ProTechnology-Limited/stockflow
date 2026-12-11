import Link from "next/link";
import { register } from "@/app/actions/auth";
import { BUSINESS_TIMEZONES, CURRENCY_OPTIONS } from "@/lib/currencies";
export default function RegisterPage() {
  return <main className="min-h-screen grid place-items-center p-5"><form action={register} className="card w-full max-w-md space-y-4">
    <h1 className="text-2xl font-bold">Create your business account</h1><p className="muted">Start managing your business with StockFlow.</p>
    <label className="block text-sm">Your name<input name="name" required minLength={2}/></label>
    <label className="block text-sm">Business name<input name="businessName" required minLength={2}/></label>
    <label className="block text-sm">Business currency<select name="currency" defaultValue="NGN">{CURRENCY_OPTIONS.map(currency=><option key={currency.code} value={currency.code}>{currency.code} — {currency.name}</option>)}</select></label>
    <label className="block text-sm">Business timezone<select name="timezone" defaultValue="UTC">{BUSINESS_TIMEZONES.map(timezone=><option key={timezone} value={timezone}>{timezone}</option>)}</select></label>
    <label className="block text-sm">Email<input name="email" type="email" required/></label>
    <label className="block text-sm">Password<input name="password" type="password" required minLength={10}/></label>
    <button className="w-full">Create account</button><p className="text-sm muted">Already registered? <Link className="text-brand" href="/login">Sign in</Link></p>
  </form></main>;
}
