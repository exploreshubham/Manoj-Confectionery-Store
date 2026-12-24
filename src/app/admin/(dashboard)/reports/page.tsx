import { createAdminClient } from "@/lib/supabase/admin";
import { formatINR } from "@/lib/utils";
import { ExportButton } from "@/components/admin/ExportButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reports" };

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const sp = await searchParams;
  const admin = createAdminClient();

  const from = sp.from ? new Date(`${sp.from}T00:00:00+05:30`) : new Date(Date.now() - 30 * 86400000);
  const to = sp.to ? new Date(`${sp.to}T23:59:59+05:30`) : new Date();

  const { data } = await admin
    .from("orders")
    .select("order_number, placed_at, customer_name, customer_mobile, total_amount, discount_total, payment_method, payment_status, status")
    .gte("placed_at", from.toISOString())
    .lte("placed_at", to.toISOString())
    .order("placed_at", { ascending: false });
  const orders = data ?? [];
  const paid = orders.filter((o) => o.payment_status === "paid");
  const total = paid.reduce((n, o) => n + Number(o.total_amount), 0);
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const todayCollection = paid.filter((o) => new Date(o.placed_at) >= todayStart).reduce((n, o) => n + Number(o.total_amount), 0);

  const byMethod = new Map<string, { count: number; amount: number }>();
  for (const o of paid) {
    const m = o.payment_method ?? "unknown";
    const cur = byMethod.get(m) ?? { count: 0, amount: 0 };
    cur.count += 1; cur.amount += Number(o.total_amount);
    byMethod.set(m, cur);
  }

  const csv = [
    ["Order", "Date", "Customer", "Mobile", "Total", "Discount", "Payment Method", "Payment Status", "Order Status"],
    ...orders.map((o) => [o.order_number, new Date(o.placed_at).toISOString(), o.customer_name, o.customer_mobile, o.total_amount, o.discount_total, o.payment_method ?? "", o.payment_status, o.status]),
  ].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-cocoa-900">Sales reports</h1>
          <p className="text-sm text-cocoa-500">Daily collection, payment breakdown and order export.</p>
        </div>
        <ExportButton csv={csv} filename={`sales-report-${sp.from ?? "30d"}-to-${sp.to ?? "today"}.csv`} />
      </div>

      <form className="flex flex-wrap items-end gap-2">
        <div><label className="label" htmlFor="from">From</label><input id="from" name="from" type="date" defaultValue={sp.from ?? ""} className="input w-auto" /></div>
        <div><label className="label" htmlFor="to">To</label><input id="to" name="to" type="date" defaultValue={sp.to ?? ""} className="input w-auto" /></div>
        <button className="btn-secondary btn-sm">Apply</button>
      </form>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="admin-card"><p className="text-xs font-semibold uppercase text-cocoa-500">Paid orders in range</p><p className="mt-1 text-2xl font-bold">{paid.length}</p></div>
        <div className="admin-card"><p className="text-xs font-semibold uppercase text-cocoa-500">Total collection</p><p className="mt-1 text-2xl font-bold">{formatINR(total)}</p></div>
        <div className="admin-card"><p className="text-xs font-semibold uppercase text-cocoa-500">Today&apos;s collection</p><p className="mt-1 text-2xl font-bold">{formatINR(todayCollection)}</p></div>
      </div>

      <div className="admin-card">
        <h2 className="mb-3 font-semibold text-cocoa-900">Collection by payment method</h2>
        {byMethod.size === 0 ? <p className="text-sm text-cocoa-500">No paid orders in this range.</p> : (
          <table className="w-full max-w-md text-sm">
            <tbody className="divide-y divide-cocoa-100">
              {[...byMethod.entries()].map(([m, v]) => (
                <tr key={m}><td className="py-2 capitalize">{m.replace("_", " ")}</td><td className="py-2 text-right text-cocoa-500">{v.count} orders</td><td className="py-2 text-right font-semibold">{formatINR(v.amount)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="admin-card overflow-x-auto p-0">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-cocoa-100 bg-cocoa-50/60 text-xs uppercase tracking-wide text-cocoa-500">
            <tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3 text-right">Amount</th></tr>
          </thead>
          <tbody className="divide-y divide-cocoa-100">
            {orders.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-cocoa-500">No orders in this range.</td></tr>}
            {orders.map((o) => (
              <tr key={o.order_number}>
                <td className="px-4 py-2.5 font-mono text-xs">{o.order_number}</td>
                <td className="px-4 py-2.5 text-cocoa-600">{new Date(o.placed_at).toLocaleString("en-IN")}</td>
                <td className="px-4 py-2.5">{o.customer_name}</td>
                <td className="px-4 py-2.5 capitalize">{o.payment_method?.replace("_", " ") ?? "—"}</td>
                <td className="px-4 py-2.5">{o.payment_status}</td>
                <td className="px-4 py-2.5 text-right font-semibold">{formatINR(o.total_amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
