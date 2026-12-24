import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatINR } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invoices" };

export default async function AdminInvoicesPage() {
  const admin = createAdminClient();
  const { data } = await admin
    .from("invoices")
    .select("id, invoice_number, invoice_date, gst_enabled, orders(order_number, customer_name, total_amount, payment_status)")
    .order("invoice_date", { ascending: false })
    .limit(200);
  const invoices = (data ?? []) as unknown as { id: string; invoice_number: string; invoice_date: string; gst_enabled: boolean; orders: { order_number: string; customer_name: string; total_amount: number; payment_status: string } | null }[];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-cocoa-900">Invoice history</h1>
        <p className="text-sm text-cocoa-500">Invoices are generated automatically the moment a payment is verified.</p>
      </div>
      <div className="admin-card overflow-x-auto p-0">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-cocoa-100 bg-cocoa-50/60 text-xs uppercase tracking-wide text-cocoa-500">
            <tr><th className="px-4 py-3">Invoice #</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Order</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3">Type</th><th className="px-4 py-3"></th></tr>
          </thead>
          <tbody className="divide-y divide-cocoa-100">
            {invoices.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-cocoa-500">No invoices yet.</td></tr>}
            {invoices.map((inv) => (
              <tr key={inv.id} className="hover:bg-cocoa-50/40">
                <td className="px-4 py-3 font-mono font-semibold">{inv.invoice_number}</td>
                <td className="px-4 py-3 text-cocoa-600">{formatDate(inv.invoice_date, false)}</td>
                <td className="px-4 py-3 font-mono text-xs">{inv.orders?.order_number ?? "—"}</td>
                <td className="px-4 py-3">{inv.orders?.customer_name ?? "—"}</td>
                <td className="px-4 py-3 text-right font-semibold">{formatINR(inv.orders?.total_amount ?? 0)}</td>
                <td className="px-4 py-3 text-xs">{inv.gst_enabled ? "GST" : "Non-GST"}</td>
                <td className="px-4 py-3 text-right"><Link href={`/invoice/${inv.id}`} className="btn-secondary btn-sm">View</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
