"use client";

import { useRef, useState } from "react";
import { Download, Printer, Share2 } from "lucide-react";
import { toast } from "sonner";
import { formatDate, formatINR } from "@/lib/utils";

export interface InvoiceData {
  invoice_number: string;
  invoice_date: string;
  gst_enabled: boolean;
  gstin: string | null;
  shop: {
    store_name: string;
    address: string;
    mobile: string;
    email: string;
    gst_rate?: number;
    footer_note?: string;
  };
  order: {
    order_number: string;
    placed_at: string;
    customer_name: string;
    customer_mobile: string;
    customer_address: string;
    customer_city: string;
    customer_pincode: string;
    subtotal: number;
    discount_total: number;
    total_amount: number;
    payment_method: string | null;
    payment_status: string;
  };
  items: { id: string; product_name: string; brand_name: string | null; quantity: number; unit_price: number; mrp: number; line_total: number }[];
}

export function InvoiceView({ data }: { data: InvoiceData }) {
  const printRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const { shop, order, items } = data;
  const gstRate = Number(shop.gst_rate ?? 0);
  const taxable = data.gst_enabled && gstRate > 0 ? order.total_amount / (1 + gstRate / 100) : order.total_amount;
  const gstAmount = data.gst_enabled && gstRate > 0 ? order.total_amount - taxable : 0;

  async function downloadPdf() {
    setBusy(true);
    try {
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const W = doc.internal.pageSize.getWidth();

      doc.setFontSize(18);
      doc.setFont("helvetica", "bold");
      doc.text(shop.store_name || "Manoj Confectionery Store", 40, 50);
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(shop.address || "", 40, 66);
      doc.text([shop.mobile, shop.email].filter(Boolean).join(" · "), 40, 79);
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("TAX INVOICE", W - 40, 50, { align: "right" });
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(`Invoice No: ${data.invoice_number}`, W - 40, 66, { align: "right" });
      doc.text(`Invoice Date: ${formatDate(data.invoice_date)}`, W - 40, 79, { align: "right" });
      if (data.gst_enabled && data.gstin) doc.text(`GSTIN: ${data.gstin}`, W - 40, 92, { align: "right" });

      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("Bill To", 40, 112);
      doc.setFont("helvetica", "normal");
      doc.text(order.customer_name, 40, 126);
      doc.text(order.customer_mobile, 40, 139);
      doc.text(`${order.customer_address}, ${order.customer_city} - ${order.customer_pincode}`, 40, 152, { maxWidth: 260 });
      doc.text(`Order ID: ${order.order_number}`, W - 40, 126, { align: "right" });
      doc.text(`Order Date: ${formatDate(order.placed_at)}`, W - 40, 139, { align: "right" });

      autoTable(doc, {
        startY: 180,
        head: [["#", "Product", "Brand", "Qty", "Unit Price", "Total"]],
        body: items.map((it, i) => [String(i + 1), it.product_name, it.brand_name ?? "-", String(it.quantity), `Rs. ${Number(it.unit_price).toFixed(2)}`, `Rs. ${Number(it.line_total).toFixed(2)}`]),
        styles: { fontSize: 8, cellPadding: 6 },
        headStyles: { fillColor: [74, 42, 30] },
        margin: { left: 40, right: 40 },
      });

      const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
      const right = W - 40;
      doc.setFontSize(9);
      doc.text(`Subtotal: Rs. ${Number(order.subtotal).toFixed(2)}`, right, finalY, { align: "right" });
      if (Number(order.discount_total) > 0) doc.text(`Discount: - Rs. ${Number(order.discount_total).toFixed(2)}`, right, finalY + 13, { align: "right" });
      if (data.gst_enabled && gstAmount > 0) {
        doc.text(`Taxable value: Rs. ${taxable.toFixed(2)}`, right, finalY + 26, { align: "right" });
        doc.text(`GST @ ${gstRate}%: Rs. ${gstAmount.toFixed(2)}`, right, finalY + 39, { align: "right" });
        doc.setFont("helvetica", "bold");
        doc.text(`Grand Total: Rs. ${Number(order.total_amount).toFixed(2)}`, right, finalY + 55, { align: "right" });
      } else {
        doc.setFont("helvetica", "bold");
        doc.text(`Grand Total: Rs. ${Number(order.total_amount).toFixed(2)}`, right, finalY + 29, { align: "right" });
      }
      const yBottom = finalY + 78;
      doc.setFont("helvetica", "normal");
      doc.text(`Payment: ${order.payment_method ?? "Online"} — ${order.payment_status.toUpperCase()}`, 40, yBottom);
      doc.text(shop.footer_note ?? "Thank you for shopping with us!", 40, yBottom + 16);

      doc.save(`${data.invoice_number}.pdf`);
    } catch {
      toast.error("Could not generate PDF");
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    const text = `${shop.store_name} — Invoice ${data.invoice_number} for order ${order.order_number}. Total ${formatINR(order.total_amount)}.`;
    try {
      if (navigator.share) await navigator.share({ title: `Invoice ${data.invoice_number}`, text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success("Invoice summary copied to clipboard");
      }
    } catch {
      /* user cancelled share */
    }
  }

  return (
    <div>
      <div className="no-print mb-5 flex flex-wrap gap-2">
        <button onClick={downloadPdf} disabled={busy} className="btn-primary btn-sm"><Download className="h-4 w-4" /> {busy ? "Generating..." : "Download PDF"}</button>
        <button onClick={() => window.print()} className="btn-secondary btn-sm"><Printer className="h-4 w-4" /> Print</button>
        <button onClick={share} className="btn-secondary btn-sm"><Share2 className="h-4 w-4" /> Share</button>
      </div>

      <div ref={printRef} className="rounded-2xl border border-cocoa-100 bg-white p-6 text-sm text-cocoa-900 shadow-sm print:border-0 print:shadow-none sm:p-10">
        <div className="flex flex-col justify-between gap-4 border-b border-cocoa-100 pb-6 sm:flex-row">
          <div>
            <p className="font-display text-2xl font-bold">{shop.store_name}</p>
            {shop.address && <p className="mt-1 text-cocoa-600">{shop.address}</p>}
            <p className="text-cocoa-600">{[shop.mobile, shop.email].filter(Boolean).join(" · ")}</p>
            {data.gst_enabled && data.gstin && <p className="mt-1 font-medium">GSTIN: {data.gstin}</p>}
          </div>
          <div className="sm:text-right">
            <p className="text-lg font-bold uppercase tracking-wide">{data.gst_enabled ? "Tax Invoice" : "Invoice"}</p>
            <p className="text-cocoa-600">Invoice No: <span className="font-mono font-semibold">{data.invoice_number}</span></p>
            <p className="text-cocoa-600">Invoice Date: {formatDate(data.invoice_date)}</p>
          </div>
        </div>

        <div className="grid gap-4 py-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-cocoa-500">Bill To</p>
            <p className="mt-1 font-semibold">{order.customer_name}</p>
            <p>{order.customer_mobile}</p>
            <p>{order.customer_address}, {order.customer_city} – {order.customer_pincode}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-bold uppercase tracking-wider text-cocoa-500">Order</p>
            <p className="mt-1 font-mono font-semibold">{order.order_number}</p>
            <p>{formatDate(order.placed_at)}</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left">
            <thead className="bg-cocoa-50 text-xs uppercase tracking-wide text-cocoa-600">
              <tr>
                <th className="px-3 py-2.5">Product</th>
                <th className="px-3 py-2.5">Brand</th>
                <th className="px-3 py-2.5 text-right">Qty</th>
                <th className="px-3 py-2.5 text-right">Unit price</th>
                <th className="px-3 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cocoa-100">
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="px-3 py-2.5 font-medium">{it.product_name}</td>
                  <td className="px-3 py-2.5">{it.brand_name ?? "—"}</td>
                  <td className="px-3 py-2.5 text-right">{it.quantity}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(it.unit_price)}</td>
                  <td className="px-3 py-2.5 text-right font-medium">{formatINR(it.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 ml-auto max-w-xs space-y-1.5">
          <div className="flex justify-between"><span className="text-cocoa-500">Subtotal</span><span>{formatINR(order.subtotal)}</span></div>
          {Number(order.discount_total) > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>− {formatINR(order.discount_total)}</span></div>}
          {data.gst_enabled && gstAmount > 0 && (
            <>
              <div className="flex justify-between text-xs text-cocoa-500"><span>Taxable value</span><span>{formatINR(taxable)}</span></div>
              <div className="flex justify-between text-xs text-cocoa-500"><span>GST @ {gstRate}% (included)</span><span>{formatINR(gstAmount)}</span></div>
            </>
          )}
          <div className="flex justify-between border-t border-cocoa-100 pt-2 text-base font-bold"><span>Total</span><span>{formatINR(order.total_amount)}</span></div>
          <p className="pt-1 text-xs text-cocoa-500">Payment: {order.payment_method ?? "Online"} · {order.payment_status.toUpperCase()}</p>
        </div>

        <p className="mt-8 border-t border-cocoa-100 pt-4 text-center text-xs text-cocoa-500">{shop.footer_note || "Thank you for shopping with us!"}</p>
      </div>
    </div>
  );
}
