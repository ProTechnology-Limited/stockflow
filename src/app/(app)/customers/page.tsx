import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { QueuedForm, CacheOfflineCatalog } from "@/components/queued-form";
export default async function Customers() {
  const {businessId}=await requireBusiness(); const rows=await prisma.customer.findMany({where:{businessId},orderBy:{createdAt:"desc"}});
  return <><CacheOfflineCatalog catalog={{businessId,customers:rows.map(customer=>({id:customer.id,name:customer.name}))}}/><h1 className="text-3xl font-bold mb-6">Customers</h1><div className="grid lg:grid-cols-[1fr_320px] gap-5"><section className="card"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th></tr></thead><tbody>{rows.map(c=><tr key={c.id}><td>{c.name}</td><td>{c.email||"—"}</td><td>{c.phone||"—"}</td></tr>)}</tbody></table>{!rows.length&&<p className="muted py-5">No customers yet.</p>}</section><QueuedForm type="customer" businessId={businessId} submitLabel="Save customer"><h2 className="font-bold">Add customer</h2><input name="name" placeholder="Full name" required/><input name="email" type="email" placeholder="Email (optional)"/><input name="phone" placeholder="Phone (optional)"/></QueuedForm></div></>;
}
