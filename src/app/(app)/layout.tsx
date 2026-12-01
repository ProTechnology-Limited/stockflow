import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions/business";
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser().catch(() => null);
  if (!user) redirect("/login");
  if (user.role === "PLATFORM_ADMIN") redirect("/admin");
  return <div className="min-h-screen md:flex">
    <aside className="sidebar md:w-64 bg-[#172033] text-white p-5">
      <Link href="/dashboard" className="text-xl font-bold block mb-7">StockFlow<span className="text-emerald-400">.</span></Link>
      <p className="text-xs uppercase tracking-widest text-slate-500 mb-2">Workspace</p>
      { [["/dashboard","Overview"],["/products","Products"],["/sales","Sales"],["/customers","Customers"],["/suppliers","Suppliers"],["/reports","Reports"],["/billing","Subscription"]].map(([href,label]) => <Link key={href} href={href}>{label}</Link>) }
      <form action={signOut} className="mt-8"><button className="!bg-slate-700 w-full">Sign out</button></form>
    </aside>
    <main className="flex-1 p-5 md:p-9 max-w-7xl">{children}</main>
  </div>;
}
