import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { createSupplier } from "@/app/actions/business";
import { CacheOfflineCatalog } from "@/components/queued-form";
export default async function Suppliers() {
  const {businessId}=await requireBusiness(); const rows=await prisma.supplier.findMany({where:{businessId},orderBy:{createdAt:"desc"}});
  return <><CacheOfflineCatalog catalog={{businessId,suppliers:rows.map(supplier=>({id:supplier.id,name:supplier.name}))}}/><h1 className="text-3xl font-bold mb-6">Suppliers</h1><div className="grid lg:grid-cols-[1fr_320px] gap-5"><section className="card"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th></tr></thead><tbody>{rows.map(s=><tr key={s.id}><td>{s.name}</td><td>{s.email||"—"}</td><td>{s.phone||"—"}</td></tr>)}</tbody></table>{!rows.length&&<p className="muted py-5">No suppliers yet.</p>}</section><form action={createSupplier} className="card space-y-3"><h2 className="font-bold">Add supplier</h2><input name="name" placeholder="Supplier name" required/><input name="email" type="email" placeholder="Email (optional)"/><input name="phone" placeholder="Phone (optional)"/><button className="w-full">Save supplier</button></form></div></>;
}
