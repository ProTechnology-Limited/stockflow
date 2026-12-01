import Link from "next/link";
export default function Home() {
  return <main className="min-h-screen flex items-center justify-center p-6">
    <section className="max-w-3xl text-center">
      <div className="text-brand font-bold tracking-wide mb-5">STOCKFLOW</div>
      <h1 className="text-5xl font-bold leading-tight">Know your stock.<br/>Understand your business.</h1>
      <p className="muted text-lg mt-5">Manage products, sales, customers and business performance from one simple workspace.</p>
      <div className="flex gap-3 justify-center mt-8"><Link className="button" href="/register">Create your business</Link><Link className="button !bg-white !text-ink border" href="/login">Sign in</Link></div>
      <p className="muted text-sm mt-10">Inventory · Sales · Customers · Reports</p>
    </section>
  </main>;
}
