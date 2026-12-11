import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { money } from "@/lib/format";
import { createProduct } from "@/app/actions/business";
import { CacheOfflineCatalog } from "@/components/queued-form";
export default async function Products() {
  const { businessId } = await requireBusiness();
  const [products,business] = await Promise.all([prisma.product.findMany({where:{businessId,active:true},orderBy:{createdAt:"desc"}}),prisma.business.findUnique({where:{id:businessId}})]);
  const catalogProducts=products.map(product=>({id:product.id,name:product.name,quantity:product.quantity,reorderLevel:product.reorderLevel,sellingPrice:product.sellingPrice.toString(),costPrice:product.costPrice.toString()}));
  return <><CacheOfflineCatalog catalog={{businessId,products:catalogProducts,currency:business?.currency}}/><h1 className="text-3xl font-bold mb-6">Products & inventory</h1><div className="grid lg:grid-cols-[1fr_340px] gap-5">
    <section className="card overflow-x-auto"><h2 className="font-bold mb-3">Your products ({products.length})</h2><table><thead><tr><th>Product</th><th>SKU</th><th>Price</th><th>In stock</th><th>Status</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.sku}</td><td>{money(Number(p.sellingPrice),business?.currency)}</td><td>{p.quantity}</td><td>{p.quantity<=p.reorderLevel?<span className="text-red-600">Low stock</span>:<span className="text-emerald-700">In stock</span>}</td></tr>)}</tbody></table>{!products.length&&<p className="muted py-5">No products yet.</p>}</section>
    <form action={createProduct} className="card space-y-3"><h2 className="font-bold">Add a product</h2><input name="name" placeholder="Product name" required/><input name="sku" placeholder="SKU / product code" required/><input name="category" placeholder="Category (optional)"/><div className="grid grid-cols-2 gap-2"><input name="costPrice" type="number" min="0" step=".01" placeholder="Cost price" required/><input name="sellingPrice" type="number" min="0" step=".01" placeholder="Selling price" required/></div><div className="grid grid-cols-2 gap-2"><input name="quantity" type="number" min="0" placeholder="Opening stock" required/><input name="reorderLevel" type="number" min="0" defaultValue="5" placeholder="Low-stock level" required/></div><button className="w-full">Save product</button></form>
  </div></>;
}
