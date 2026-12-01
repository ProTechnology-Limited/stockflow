import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { createCustomer } from "@/app/actions/business";
export default async function Customers() {
  const {businessId}=await requireBusiness(); const rows=await prisma.customer.findMany({where:{businessId},orderBy:{createdAt:"desc"}});
  return <><h1 className="text-3xl font-bold mb-6">Customers</h1><div className="grid lg:grid-cols-[1fr_320px] gap-5"><section className="card"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th></tr></thead><tbody>{rows.map(c=><tr key={c.id}><td>{c.name}</td><td>{c.email||"—"}</td><td>{c.phone||"—"}</td></tr>)}</tbody></table>{!rows.length&&<p className="muted py-5">No customers yet.</p>}</section><form action={createCustomer} className="card space-y-3"><h2 className="font-bold">Add customer</h2><input name="name" placeholder="Full name" required/><input name="email" type="email" placeholder="Email (optional)"/><input name="phone" placeholder="Phone (optional)"/><button className="w-full">Save customer</button></form></div></>;
}
