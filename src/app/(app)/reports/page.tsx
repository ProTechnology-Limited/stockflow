import { Prisma } from "@prisma/client";
import { money } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { zonedDayStart, zonedMonthStart } from "@/lib/business-dates";

export default async function Reports({ searchParams }: { searchParams: { question?: string } }) {
  const { businessId } = await requireBusiness();
  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId } });
  const now = new Date();
  const today = zonedDayStart(now, business.timezone);
  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const currentMonth = zonedMonthStart(now, business.timezone);
  const nextMonth = zonedMonthStart(now, business.timezone, 1);
  const previousMonth = zonedMonthStart(now, business.timezone, -1);

  const [sales, products, todaySales, recentItemSales, customerBalances, currentExpenses, previousExpenses, currentExpenseCategories, previousExpenseCategories] = await Promise.all([
    prisma.sale.aggregate({ where: { businessId }, _sum: { total: true, costTotal: true }, _count: true }),
    prisma.product.findMany({ where: { businessId, active: true }, select: { id: true, name: true, quantity: true, reorderLevel: true, costPrice: true } }),
    prisma.sale.aggregate({ where: { businessId, createdAt: { gte: today } }, _sum: { total: true, costTotal: true }, _count: true }),
    prisma.saleItem.groupBy({ by: ["productId"], where: { sale: { is: { businessId, createdAt: { gte: thirtyDaysAgo } } } }, _sum: { quantity: true } }),
    prisma.$queryRaw<Array<{ customerId: string; name: string; balance: Prisma.Decimal }>>`
      SELECT c."id" AS "customerId", c."name",
        SUM(GREATEST(s."total" - COALESCE(p."paid", 0), 0)) AS "balance"
      FROM "Customer" c
      JOIN "Sale" s ON s."customerId" = c."id" AND s."businessId" = c."businessId"
      LEFT JOIN (
        SELECT "saleId", SUM("amount") AS "paid"
        FROM "SalePayment"
        WHERE "businessId" = ${businessId}
        GROUP BY "saleId"
      ) p ON p."saleId" = s."id"
      WHERE c."businessId" = ${businessId}
      GROUP BY c."id", c."name"
      HAVING SUM(GREATEST(s."total" - COALESCE(p."paid", 0), 0)) > 0
      ORDER BY "balance" DESC
      LIMIT 5
    `,
    prisma.expense.aggregate({ where: { businessId, incurredAt: { gte: currentMonth, lt: nextMonth } }, _sum: { amount: true } }),
    prisma.expense.aggregate({ where: { businessId, incurredAt: { gte: previousMonth, lt: currentMonth } }, _sum: { amount: true } }),
    prisma.expense.groupBy({ by: ["category"], where: { businessId, incurredAt: { gte: currentMonth, lt: nextMonth } }, _sum: { amount: true } }),
    prisma.expense.groupBy({ by: ["category"], where: { businessId, incurredAt: { gte: previousMonth, lt: currentMonth } }, _sum: { amount: true } })
  ]);

  const stockValue = products.reduce((sum, product) => sum + product.quantity * Number(product.costPrice), 0);
  const revenue = Number(sales._sum.total || 0);
  const cost = Number(sales._sum.costTotal || 0);
  const todayRevenue = Number(todaySales._sum.total || 0);
  const todayProfit = todayRevenue - Number(todaySales._sum.costTotal || 0);
  const unitsSold = new Map(recentItemSales.map(item => [item.productId, item._sum.quantity || 0]));
  const restock = products
    .filter(product => product.reorderLevel > 0 && product.quantity <= product.reorderLevel)
    .sort((a, b) => a.quantity - b.quantity)
    .slice(0, 5);
  const slowMoving = products
    .filter(product => product.quantity > 0)
    .sort((a, b) => (unitsSold.get(a.id) || 0) - (unitsSold.get(b.id) || 0))
    .slice(0, 5);
  const expenseTotal = Number(currentExpenses._sum.amount || 0);
  const previousExpenseTotal = Number(previousExpenses._sum.amount || 0);
  const previousByCategory = new Map(previousExpenseCategories.map(category => [category.category, Number(category._sum.amount || 0)]));
  const expenseDrivers = currentExpenseCategories
    .map(category => ({ name: category.category, change: Number(category._sum.amount || 0) - (previousByCategory.get(category.category) || 0) }))
    .filter(category => category.change > 0)
    .sort((a, b) => b.change - a.change)
    .slice(0, 3);
  const question = searchParams.question?.trim().slice(0, 200) || "";
  const query = question.toLowerCase();
  let answer = "";
  if (query.includes("branch")) {
    answer = "Branch-level profitability is not available because this workspace does not yet track branches or branch-specific stock and expenses.";
  } else if (query.includes("profit") && (query.includes("today") || query.includes("day"))) {
    answer = `Today's gross profit is ${money(todayProfit, business.currency)}, from ${todaySales._count} sales. This excludes operating expenses, taxes, and refunds.`;
  } else if (query.includes("slow") || query.includes("selling slowly")) {
    answer = slowMoving.length
      ? `Slowest-moving stocked products over the last 30 days: ${slowMoving.map(product => `${product.name} (${unitsSold.get(product.id) || 0} sold)`).join(", ")}.`
      : "There are no active products with stock on hand to compare.";
  } else if (query.includes("restock") || query.includes("replenish") || (query.includes("stock") && query.includes("tomorrow"))) {
    answer = restock.length
      ? `Prioritize these products at or below reorder level: ${restock.map(product => `${product.name} (${product.quantity} in stock; reorder level ${product.reorderLevel})`).join(", ")}.`
      : "No products are currently at or below their reorder levels.";
  } else if (query.includes("owe") || query.includes("customer") || query.includes("balance")) {
    answer = customerBalances.length
      ? `Largest outstanding customer balances: ${customerBalances.map(customer => `${customer.name} (${money(Number(customer.balance), business.currency)})`).join(", ")}.`
      : "There are no recorded outstanding customer balances.";
  } else if (query.includes("expense") || query.includes("spend")) {
    answer = expenseDrivers.length
      ? `Expenses this month are ${money(expenseTotal, business.currency)}, versus ${money(previousExpenseTotal, business.currency)} last month. Biggest category increases: ${expenseDrivers.map(category => `${category.name} (+${money(category.change, business.currency)})`).join(", ")}.`
      : `Expenses this month are ${money(expenseTotal, business.currency)}, versus ${money(previousExpenseTotal, business.currency)} last month. No category increase is recorded.`;
  } else if (question) {
    answer = "I can answer questions about today's gross profit, slow-moving products, restocking, outstanding customers, and expense changes. Branch comparisons are not available yet.";
  }

  return <>
    <h1 className="text-3xl font-bold mb-6">Business reports</h1>
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {[
        ["Sales count", sales._count],
        ["Revenue", money(revenue, business.currency)],
        ["Gross profit", money(revenue - cost, business.currency)],
        ["Stock cost value", money(stockValue, business.currency)]
      ].map(([label, value]) => <div className="card" key={String(label)}><p className="muted text-sm">{label}</p><p className="text-2xl font-bold mt-2">{value}</p></div>)}
    </div>
    <section className="mt-8">
      <div className="mb-4"><h2 className="text-2xl font-bold">Business manager</h2><p className="muted mt-1">Ask a question about your recorded sales, stock, receipts or expenses. Answers are generated locally from your business data.</p></div>
      <form method="get" action="/reports" className="card mb-4 flex flex-col sm:flex-row gap-3">
        <input name="question" maxLength={200} defaultValue={question} placeholder="How much profit did I make today?" aria-label="Ask your business manager"/>
        <button className="sm:shrink-0">Ask</button>
      </form>
      {answer && <div className="card mb-4" aria-live="polite"><p className="text-sm font-bold">Answer</p><p className="mt-2">{answer}</p></div>}
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="card"><p className="muted text-sm">Gross profit today</p><p className="text-2xl font-bold mt-2">{money(todayProfit, business.currency)}</p><p className="muted text-sm mt-2">From {todaySales._count} sales and {money(todayRevenue, business.currency)} revenue.</p></div>
        <div className="card sm:col-span-2 xl:col-span-2">
          <h3 className="font-bold mb-3">Restock attention</h3>
          {restock.length ? <ul className="space-y-2">{restock.map(product => <li className="flex justify-between gap-3 text-sm" key={product.id}><span>{product.name}</span><span className="muted">{product.quantity} in stock · reorder level {product.reorderLevel}</span></li>)}</ul> : <p className="muted text-sm">No products are at or below their reorder level.</p>}
        </div>
        <div className="card">
          <h3 className="font-bold mb-3">Slow-moving products</h3>
          <p className="muted text-xs mb-3">Lowest units sold in the last 30 days; only products currently in stock.</p>
          {slowMoving.length ? <ul className="space-y-2">{slowMoving.map(product => <li className="flex justify-between gap-3 text-sm" key={product.id}><span>{product.name}</span><span className="muted">{unitsSold.get(product.id) || 0} sold</span></li>)}</ul> : <p className="muted text-sm">No active products currently have stock on hand.</p>}
        </div>
        <div className="card">
          <h3 className="font-bold mb-3">Customers with highest outstanding balances</h3>
          {customerBalances.length ? <ul className="space-y-2">{customerBalances.map(customer => <li className="flex justify-between gap-3 text-sm" key={customer.customerId}><span>{customer.name}</span><span className="font-medium">{money(Number(customer.balance), business.currency)}</span></li>)}</ul> : <p className="muted text-sm">No recorded customer balances are outstanding.</p>}
        </div>
        <div className="card sm:col-span-2">
          <h3 className="font-bold mb-2">Expense trend this month</h3>
          <p className="text-xl font-bold">{money(expenseTotal, business.currency)}</p>
          <p className="muted text-sm mt-1">Previous month: {money(previousExpenseTotal, business.currency)} · {expenseTotal > previousExpenseTotal ? "increase" : expenseTotal < previousExpenseTotal ? "decrease" : "no change"} of {money(Math.abs(expenseTotal - previousExpenseTotal), business.currency)}</p>
          {expenseDrivers.length ? <p className="text-sm mt-3">Largest category increases: {expenseDrivers.map(category => `${category.name} (+${money(category.change, business.currency)})`).join(", ")}.</p> : <p className="muted text-sm mt-3">{expenseTotal > previousExpenseTotal ? "No category-level breakdown is available yet." : "No expense category increased compared with last month."}</p>}
        </div>
      </div>
      <p className="muted text-xs mt-4">Day and month periods use {business.timezone}. Expense comparisons reflect recorded categories. Branch comparisons are unavailable until branches are modeled.</p>
    </section>
    <p className="muted text-sm mt-6">Gross profit uses product cost captured at the time of sale. It excludes expenses, taxes, and refunds.</p>
  </>;
}
