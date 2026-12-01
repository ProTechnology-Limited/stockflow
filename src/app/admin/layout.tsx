import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";
export default async function AdminLayout({children}:{children:React.ReactNode}) {
  const user=await requirePlatformAdmin().catch(()=>null); if(!user) redirect("/login");
  return <div className="min-h-screen md:flex"><aside className="sidebar bg-[#172033] text-white p-5 md:w-64"><Link href="/admin" className="text-xl font-bold block mb-7">StockFlow Admin</Link><Link href="/admin">Overview</Link><Link href="/admin/payments">Payment approvals</Link></aside><main className="flex-1 p-6 md:p-9">{children}</main></div>;
}
