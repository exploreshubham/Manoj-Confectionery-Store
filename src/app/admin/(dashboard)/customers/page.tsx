import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatINR } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Customers" };

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const admin = createAdminClient();
  let query = admin.from("customers").select("id, full_name, mobile, city, created_at, users(email)").order("created_at", { ascending: false }).limit(200);
  if (q) {
    const term = q.replace(/[%_,()*]/g, " ").trim().slice(0, 80);
    if (term) query = query.or(`full_name.ilike.%${term}%,mobile.ilike.%${term}%`);
  }
  const { data: customers } = await query;

  const { data: orders } = await admin.from("orders").select("customer_id, total_amount, payment_status").in("payment_status", ["paid", "refund_pending", "refunded"]);
  const totals = new Map<string, { count: number; amount: number }>();
  for (const o of orders ?? []) {
    if (!o.customer_id) continue;
    const cur = totals.get(o.customer_id) ?? { count: 0, amount: 0 };
    cur.count += 1;
    cur.amount += Number(o.total_amount);
    totals.set(o.customer_id, cur);
  }

  const rows = (customers ?? []) as unknown as { id: string; full_name: string; mobile: string | null; city: string | null; created_at: string; users: { email: string | null } | null }[];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-cocoa-900">Customers</h1>
        <p className="text-sm text-cocoa-500">Registered customers and their paid order history.</p>
      </div>
      <form className="flex gap-2">
        <input name="q" defaultValue={q ?? ""} placeholder="Name or mobile" className="input max-w-xs" />
        <button className="btn-secondary btn-sm">Search</button>
      </form>
      <div className="admin-card overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-cocoa-100 bg-cocoa-50/60 text-xs uppercase tracking-wide text-cocoa-500">
            <tr>
              <th className="px-4 py-3">Customer ID</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Mobile</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">City</th>
              <th className="px-4 py-3 text-right">Orders</th>
              <th className="px-4 py-3 text-right">Purchases</th>
              <th className="px-4 py-3">Registered</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cocoa-100">
            {rows.length === 0 && <tr><td colSpan={8} className="px-4 py-10 text-center text-cocoa-500">No customers yet.</td></tr>}
            {rows.map((c) => {
              const t = totals.get(c.id) ?? { count: 0, amount: 0 };
              return (
                <tr key={c.id} className="hover:bg-cocoa-50/40">
                  <td className="px-4 py-3 font-mono text-[11px] text-cocoa-500">{c.id.slice(0, 8)}</td>
                  <td className="px-4 py-3 font-medium text-cocoa-900">{c.full_name || "—"}</td>
                  <td className="px-4 py-3">{c.mobile ?? "—"}</td>
                  <td className="px-4 py-3 text-cocoa-600">{c.users?.email ?? "—"}</td>
                  <td className="px-4 py-3">{c.city ?? "—"}</td>
                  <td className="px-4 py-3 text-right">{t.count}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatINR(t.amount)}</td>
                  <td className="px-4 py-3 text-xs text-cocoa-500">{formatDate(c.created_at, false)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
