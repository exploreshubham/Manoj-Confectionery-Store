import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStoreSettings } from "@/lib/data/catalog";
import { InvoiceView, type InvoiceData } from "@/components/invoice/InvoiceView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invoice" };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) notFound();

  // RLS: customer sees only own invoices; admin sees all.
  const { data: invoice } = await supabase
    .from("invoices")
    .select("*, orders(*, order_items(*))")
    .eq("id", id)
    .maybeSingle();
  if (!invoice || !invoice.orders) notFound();

  const settings = await getStoreSettings();
  const order = invoice.orders;
  const snap = invoice.shop_snapshot ?? {};
  const isAdmin = await supabase.from("admin_users").select("id").eq("id", user.id).maybeSingle().then((r) => !!r.data);

  const data: InvoiceData = {
    invoice_number: invoice.invoice_number,
    invoice_date: invoice.invoice_date,
    gst_enabled: invoice.gst_enabled,
    gstin: invoice.gstin,
    shop: {
      store_name: snap.store_name ?? settings?.store_name ?? "Manoj Confectionery Store",
      address: snap.address ?? settings?.address ?? "",
      mobile: snap.mobile ?? settings?.mobile ?? "",
      email: snap.email ?? settings?.email ?? "",
      gst_rate: snap.gst_rate ?? settings?.gst_rate ?? 0,
      footer_note: snap.footer_note ?? settings?.invoice_footer_note ?? "",
    },
    order: {
      order_number: order.order_number,
      placed_at: order.placed_at,
      customer_name: order.customer_name,
      customer_mobile: order.customer_mobile,
      customer_address: order.customer_address,
      customer_city: order.customer_city,
      customer_pincode: order.customer_pincode,
      subtotal: Number(order.subtotal),
      discount_total: Number(order.discount_total),
      total_amount: Number(order.total_amount),
      payment_method: order.payment_method,
      payment_status: order.payment_status,
    },
    items: (order.order_items ?? []).map((it: { id: string; product_name: string; brand_name: string | null; quantity: number; unit_price: number; mrp: number; line_total: number }) => ({
      id: it.id, product_name: it.product_name, brand_name: it.brand_name, quantity: it.quantity,
      unit_price: Number(it.unit_price), mrp: Number(it.mrp), line_total: Number(it.line_total),
    })),
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="no-print mb-5 flex items-center justify-between">
        <Link href={isAdmin ? `/admin/orders/${order.id}` : `/orders/${order.id}`} className="text-sm font-medium text-cocoa-600 hover:underline">← Back to order</Link>
        <span className="text-xs text-cocoa-400">Invoice PDF also downloadable from My Orders</span>
      </div>
      <InvoiceView data={data} />
    </main>
  );
}
