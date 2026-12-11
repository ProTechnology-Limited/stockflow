import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";

export default async function AdminHome() {
 const [businesses,users,pending,active]=await Promise.all([prisma.business.count(),prisma.user.count(),prisma.subscriptionPayment.count({where:{status:"PENDING"}}),prisma.subscription.count({where:{status:"ACTIVE",endsAt:{gt:new Date()}}})]);
 return <><h1 className="text-3xl font-bold mb-6">Platform overview</h1><div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">{[["Businesses",businesses],["Users",users],["Pending payments",pending],["Active subscriptions",active]].map(([k,v])=><div className="card" key={String(k)}><p className="muted">{k}</p><p className="text-3xl font-bold mt-2">{v}</p></div>)}</div></>;
}
