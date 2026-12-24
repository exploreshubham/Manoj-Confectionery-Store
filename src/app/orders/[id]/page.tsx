import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, Store } from "lucide-react";
import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCategories, getStoreSettings } from "@/lib/data/catalog";
import { ORDER_STATUS_COLORS, ORDER_STATUS_LABELS, PAYMENT_STATUS_COLORS, PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { cn, formatDate, formatINR } from "@/lib/utils";

export const metadata = { title: "Order details" };
export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  const { id } = await params;
  const { new: isNew } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/orders/${id}`);

  const [categories, settings] = await Promise.all([getCategories(), getStoreSettings()]);
  // RLS guarantees this returns nothing unless the order belongs to this customer.
  const { data: order } = await supabase
    .from("orders")
    .select("*, order_items(*), invoices(id, invoice_number, invoice_date)")
    .eq("id", id)
    .maybeSingle();
  if (!order) notFound();

  const invoice = Array.isArray(order.invoices) ? order.invoices[0] : order.invoices;

  return (
    <>
      <Header storeName={settings?.store_name ?? "Manoj Confectionery Store"} categories={categories} user={{ email: user.email ?? null, name: null }} />
      <main className="container-x max-w-3xl py-10">
        {isNew === "1" && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl bg-emerald-50 p-5 text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Payment successful — order confirmed!</p>
              <p className="text-sm">Show your pickup code at the counter to collect your order.</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-cocoa-500">Order</p>
            <h1 className="font-display text-2xl font-bold text-cocoa-900">{order.order_number}</h1>
            <p className="text-sm text-cocoa-500">Placed {formatDate(order.placed_at)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={cn("badge", ORDER_STATUS_COLORS[order.status as keyof typeof ORDER_STATUS_COLORS])}>{ORDER_STATUS_LABELS[order.status as keyof typeof ORDER_STATUS_LABELS]}</span>
            <span className={cn("badge", PAYMENT_STATUS_COLORS[order.payment_status as keyof typeof PAYMENT_STATUS_COLORS])}>{PAYMENT_STATUS_LABELS[order.payment_status as keyof typeof PAYMENT_STATUS_LABELS]}</span>
          </div>
        </div>

        {order.payment_status === "paid" && order.status !== "picked_up" && order.status !== "cancelled" && (
          <section className="card mt-6 flex flex-col items-center gap-2 border-2 border-dashed border-gold-400 p-6 text-center">
            <Store className="h-6 w-6 text-gold-600" />
            <p className="text-xs font-semibold uppercase tracking-widest text-cocoa-500">Pickup code</p>
            <p className="font-mono text-3xl font-bold tracking-[0.3em] text-cocoa-900">{order.pickup_code}</p>
            <p className="max-w-sm text-xs text-cocoa-500">{settings?.pickup_instructions}</p>
          </section>
        )}

        <section className="card mt-6 divide-y divide-cocoa-100">
          {order.order_items.map((item: { id: string; product_name: string; brand_name: string | null; quantity: number; unit_price: number; line_total: number }) => (
            <div key={item.id} className="flex items-center justify-between gap-4 p-4">
              <div>
                <p className="font-medium text-cocoa-900">{item.product_name}</p>
                <p className="text-xs text-cocoa-500">{item.brand_name ?? ""} · {item.quantity} × {formatINR(item.unit_price)}</p>
              </div>
              <p className="font-semibold">{formatINR(item.line_total)}</p>
            </div>
          ))}
          <div className="space-y-1.5 p-4 text-sm">
            <div className="flex justify-between text-cocoa-600"><span>Subtotal</span><span>{formatINR(order.subtotal)}</span></div>
            {Number(order.discount_total) > 0 && (
              <div className="flex justify-between text-emerald-700"><span>Discount {order.coupon_code ? `(${order.coupon_code})` : ""}</span><span>− {formatINR(order.discount_total)}</span></div>
            )}
            <div className="flex justify-between pt-2 text-base font-bold"><span>Total</span><span>{formatINR(order.total_amount)}</span></div>
          </div>
        </section>

        <section className="card mt-6 p-5 text-sm">
          <p className="font-semibold text-cocoa-900">Pickup details</p>
          <p className="mt-1 text-cocoa-600">{order.customer_name} · {order.customer_mobile}</p>
          <p className="text-cocoa-600">{order.customer_address}, {order.customer_city} – {order.customer_pincode}</p>
        </section>

        <div className="mt-6 flex flex-wrap gap-3">
          {invoice && (
            <Link href={`/invoice/${invoice.id}`} className="btn-secondary">View / download invoice</Link>
          )}
          <Link href={`/support?order=${order.id}`} className="btn-secondary">Report an issue</Link>
          <Link href="/orders" className="btn-secondary">All orders</Link>
        </div>
      </main>
      <Footer settings={settings} />
    </>
  );
}
