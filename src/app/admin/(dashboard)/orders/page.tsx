import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { ORDER_STATUS_COLORS, ORDER_STATUS_LABELS, PAYMENT_STATUS_COLORS, PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { cn, formatDate, formatINR } from "@/lib/utils";
import type { OrderStatus, PaymentStatus } from "@/types";
import { ExpireUnpaidButton } from "@/components/admin/ExpireUnpaidButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Orders" };

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status, q } = await searchParams;
  const admin = createAdminClient();
  let query = admin
    .from("orders")
    .select("id, order_number, customer_name, customer_mobile, total_amount, status, payment_status, payment_method, placed_at, order_items(quantity)")
    .order("placed_at", { ascending: false })
    .limit(200);
  if (status) query = query.eq("status", status);
  if (q) {
    const term = q.replace(/[%_,()*]/g, " ").trim().slice(0, 80);
    if (term) query = query.or(`order_number.ilike.%${term}%,customer_name.ilike.%${term}%,customer_mobile.ilike.%${term}%`);
  }
  const { data } = await query;
  const orders = (data ?? []) as unknown as {
    id: string; order_number: string; customer_name: string; customer_mobile: string; total_amount: number;
    status: OrderStatus; payment_status: PaymentStatus; payment_method: string | null; placed_at: string; order_items: { quantity: number }[];
  }[];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-cocoa-900">Orders</h1>
          <p className="text-sm text-cocoa-500">Every paid order appears here in real time. Unpaid orders expire after 30 minutes.</p>
        </div>
        <ExpireUnpaidButton />
      </div>

      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q ?? ""} placeholder="Order #, customer name or mobile" className="input max-w-xs" />
        <select name="status" defaultValue={status ?? ""} className="input w-auto">
          <option value="">All statuses</option>
          {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((s) => (
            <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>
          ))}
        </select>
        <button className="btn-secondary btn-sm">Filter</button>
      </form>

      <div className="admin-card overflow-x-auto p-0">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-cocoa-100 bg-cocoa-50/60 text-xs uppercase tracking-wide text-cocoa-500">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cocoa-100">
            {orders.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-cocoa-500">No orders found.</td></tr>}
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-cocoa-50/40">
                <td className="px-4 py-3">
                  <Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold text-cocoa-900 hover:underline">{o.order_number}</Link>
                  <p className="text-xs text-cocoa-500">{formatDate(o.placed_at)}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-cocoa-900">{o.customer_name}</p>
                  <p className="text-xs text-cocoa-500">{o.customer_mobile}</p>
                </td>
                <td className="px-4 py-3 text-cocoa-600">{o.order_items.reduce((n, i) => n + i.quantity, 0)}</td>
                <td className="px-4 py-3 font-semibold">{formatINR(o.total_amount)}</td>
                <td className="px-4 py-3">
                  <span className={cn("badge", PAYMENT_STATUS_COLORS[o.payment_status])}>{PAYMENT_STATUS_LABELS[o.payment_status]}</span>
                  {o.payment_method && <p className="mt-1 text-[11px] text-cocoa-400">{o.payment_method}</p>}
                </td>
                <td className="px-4 py-3">
                  <span className={cn("badge", ORDER_STATUS_COLORS[o.status])}>{ORDER_STATUS_LABELS[o.status]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
