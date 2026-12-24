import Link from "next/link";
import { redirect } from "next/navigation";
import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCategories, getStoreSettings } from "@/lib/data/catalog";
import { ORDER_STATUS_COLORS, ORDER_STATUS_LABELS, PAYMENT_STATUS_COLORS, PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { cn, formatDate, formatINR } from "@/lib/utils";
import type { Order } from "@/types";

export const metadata = { title: "My Orders" };
export const dynamic = "force-dynamic";

export default async function MyOrdersPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/orders");

  const [categories, settings] = await Promise.all([getCategories(), getStoreSettings()]);
  const { data } = await supabase
    .from("orders")
    .select("id, order_number, placed_at, total_amount, status, payment_status, order_items(product_name, quantity)")
    .order("placed_at", { ascending: false })
    .limit(50);
  const orders = (data ?? []) as unknown as (Pick<Order, "id" | "order_number" | "placed_at" | "total_amount" | "status" | "payment_status"> & { order_items: { product_name: string; quantity: number }[] })[];

  return (
    <>
      <Header storeName={settings?.store_name ?? "Manoj Confectionery Store"} categories={categories} user={{ email: user.email ?? null, name: null }} />
      <main className="container-x py-10">
        <h1 className="section-title">My orders</h1>
        <p className="mt-1 text-sm text-cocoa-500">Track pickups, payments and invoices.</p>

        {orders.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-cocoa-200 bg-white p-12 text-center">
            <p className="font-semibold text-cocoa-800">No orders yet</p>
            <Link href="/products" className="btn-primary mt-5">Start shopping</Link>
          </div>
        ) : (
          <ul className="mt-8 space-y-4">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/orders/${o.id}`} className="card block p-5 transition hover:-translate-y-0.5 hover:shadow-soft">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-cocoa-900">{o.order_number}</p>
                      <p className="text-xs text-cocoa-500">{formatDate(o.placed_at)}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className={cn("badge", ORDER_STATUS_COLORS[o.status])}>{ORDER_STATUS_LABELS[o.status]}</span>
                      <span className={cn("badge", PAYMENT_STATUS_COLORS[o.payment_status])}>{PAYMENT_STATUS_LABELS[o.payment_status]}</span>
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-1 text-sm text-cocoa-600">
                    {o.order_items.map((i) => `${i.product_name} × ${i.quantity}`).join(", ")}
                  </p>
                  <p className="mt-2 text-right font-bold text-cocoa-900">{formatINR(o.total_amount)}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <Footer settings={settings} />
    </>
  );
}
