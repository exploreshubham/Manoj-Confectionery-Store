import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { ORDER_STATUS_COLORS, ORDER_STATUS_LABELS, PAYMENT_STATUS_COLORS, PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { cn, formatDate, formatINR } from "@/lib/utils";
import { OrderActions } from "@/components/admin/OrderActions";
import type { OrderStatus, PaymentStatus } from "@/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Order details" };

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("*, order_items(*), payments(*), invoices(id, invoice_number)")
    .eq("id", id)
    .maybeSingle();
  if (!order) notFound();

  const payment = Array.isArray(order.payments) ? order.payments[order.payments.length - 1] : null;
  const invoice = Array.isArray(order.invoices) ? order.invoices[0] : null;
  const paymentPayload = (payment?.raw_payload ?? {}) as Record<string, unknown>;
  const upiUtr = typeof paymentPayload.upi_transaction_id === "string" ? paymentPayload.upi_transaction_id : null;
  const hasPendingUpi = payment?.method === "upi" && payment?.status === "pending" && !!upiUtr;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/admin/orders" className="text-xs font-medium text-cocoa-500 hover:underline">← All orders</Link>
          <h1 className="mt-1 font-display text-2xl font-bold text-cocoa-900">{order.order_number}</h1>
          <p className="text-sm text-cocoa-500">Placed {formatDate(order.placed_at)}</p>
        </div>
        <OrderActions orderId={order.id} status={order.status as OrderStatus} paymentStatus={order.payment_status} hasPendingUpi={hasPendingUpi} />
      </div>

      <div className="flex flex-wrap gap-2">
        <span className={cn("badge", ORDER_STATUS_COLORS[order.status as OrderStatus])}>{ORDER_STATUS_LABELS[order.status as OrderStatus]}</span>
        <span className={cn("badge", PAYMENT_STATUS_COLORS[order.payment_status as PaymentStatus])}>{PAYMENT_STATUS_LABELS[order.payment_status as PaymentStatus]}</span>
        {order.pickup_code && <span className="badge bg-cocoa-100 text-cocoa-800">Pickup code: {order.pickup_code}</span>}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="admin-card lg:col-span-2 space-y-4">
          <h2 className="font-semibold text-cocoa-900">Items</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-cocoa-500">
              <tr><th className="pb-2">Product</th><th className="pb-2">MRP</th><th className="pb-2">Price</th><th className="pb-2">Qty</th><th className="pb-2 text-right">Subtotal</th></tr>
            </thead>
            <tbody className="divide-y divide-cocoa-100">
              {order.order_items.map((it: { id: string; product_name: string; brand_name: string | null; mrp: number; unit_price: number; quantity: number; line_total: number }) => (
                <tr key={it.id}>
                  <td className="py-2.5"><p className="font-medium text-cocoa-900">{it.product_name}</p><p className="text-xs text-cocoa-500">{it.brand_name ?? ""}</p></td>
                  <td className="py-2.5 text-cocoa-500">{formatINR(it.mrp)}</td>
                  <td className="py-2.5">{formatINR(it.unit_price)}</td>
                  <td className="py-2.5">{it.quantity}</td>
                  <td className="py-2.5 text-right font-semibold">{formatINR(it.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="space-y-1 border-t border-cocoa-100 pt-3 text-sm">
            <div className="flex justify-between"><span className="text-cocoa-500">Subtotal</span><span>{formatINR(order.subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-cocoa-500">Discount {order.coupon_code ? `(${order.coupon_code})` : ""}</span><span>− {formatINR(order.discount_total)}</span></div>
            <div className="flex justify-between text-base font-bold"><span>Grand total</span><span>{formatINR(order.total_amount)}</span></div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="admin-card text-sm">
            <h2 className="font-semibold text-cocoa-900">Customer</h2>
            <p className="mt-2 font-medium">{order.customer_name}</p>
            <p className="text-cocoa-600">{order.customer_mobile}</p>
            <p className="mt-1 text-cocoa-600">{order.customer_address}</p>
            <p className="text-cocoa-600">{order.customer_city} – {order.customer_pincode}</p>
            <p className="mt-2 text-xs text-cocoa-400">Customer ID: {order.customer_id ?? "—"}</p>
          </div>

          <div className="admin-card text-sm">
            <h2 className="font-semibold text-cocoa-900">Payment</h2>
            <dl className="mt-2 space-y-1">
              <div className="flex justify-between"><dt className="text-cocoa-500">Method</dt><dd>{order.payment_method ?? "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-cocoa-500">Status</dt><dd>{PAYMENT_STATUS_LABELS[order.payment_status as PaymentStatus]}</dd></div>
              <div className="flex justify-between"><dt className="text-cocoa-500">Amount</dt><dd>{formatINR(order.total_amount)}</dd></div>
              <div className="flex justify-between"><dt className="text-cocoa-500">Verified</dt><dd>{formatDate(payment?.verified_at, false)}</dd></div>
            </dl>
            <p className="mt-2 break-all text-[11px] text-cocoa-400">UPI UTR: {upiUtr ?? payment?.razorpay_payment_id ?? "—"}</p>
            {hasPendingUpi && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Customer submitted a UPI reference. Verify the credit in your bank / UPI app before approving.</p>}
          </div>

          {invoice && (
            <Link href={`/invoice/${invoice.id}`} className="btn-secondary w-full">View invoice {invoice.invoice_number}</Link>
          )}
        </div>
      </div>
    </div>
  );
}
