import Link from "next/link";
import { login } from "@/app/actions/auth";
export default function LoginPage() {
  return <main className="min-h-screen grid place-items-center p-5"><form action={login} className="card w-full max-w-md space-y-4">
    <h1 className="text-2xl font-bold">Welcome back</h1><p className="muted">Sign in to your StockFlow workspace.</p>
    <label className="block text-sm">Email<input name="email" type="email" required autoComplete="email" /></label>
    <label className="block text-sm">Password<input name="password" type="password" required autoComplete="current-password" /></label>
    <button className="w-full">Sign in</button><p className="text-sm muted">New to StockFlow? <Link className="text-brand" href="/register">Create an account</Link></p>
  </form></main>;
}
