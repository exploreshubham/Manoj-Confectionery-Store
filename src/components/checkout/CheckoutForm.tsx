"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Banknote, CheckCircle2, CreditCard, QrCode, ShieldCheck, Smartphone, Store } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/components/cart/CartProvider";
import { formatINR } from "@/lib/utils";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (event: string, cb: (payload: unknown) => void) => void };
  }
}

interface CheckoutProps {
  customer: { name: string; email: string | null; mobile: string | null; address: string | null; city: string | null; pincode: string | null } | null;
  loggedIn: boolean;
  upiId: string;
  storeName: string;
  pickupInstructions: string;
}

const PAYMENT_METHODS = [
  { icon: Smartphone, label: "UPI apps", text: "Google Pay, PhonePe, Paytm & more" },
  { icon: QrCode, label: "UPI QR Code", text: "Scan & pay from any UPI app" },
  { icon: CreditCard, label: "Cards", text: "Debit & credit cards" },
  { icon: Banknote, label: "Net Banking", text: "All major banks" },
];

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutForm({ customer, loggedIn, upiId, storeName, pickupInstructions }: CheckoutProps) {
  const { lines, subtotal, clear } = useCart();
  const router = useRouter();
  const [form, setForm] = useState({
    customer_name: customer?.name ?? "",
    customer_mobile: customer?.mobile ?? "",
    customer_address: customer?.address ?? "",
    customer_city: customer?.city ?? "",
    customer_pincode: customer?.pincode ?? "",
  });
  const [coupon, setCoupon] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"idle" | "creating" | "open" | "verifying">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loggedIn) router.replace("/login?next=/checkout");
  }, [loggedIn, router]);

  if (!loggedIn) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Please log in to checkout</h1>
        <Link href="/login?next=/checkout" className="btn-primary mt-5">Log in</Link>
      </div>
    );
  }

  if (lines.length === 0 && status !== "verifying") {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Your cart is empty</h1>
        <Link href="/products" className="btn-primary mt-5">Browse products</Link>
      </div>
    );
  }

  function update(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    setError(null);
  }

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    setStatus("creating");

    try {
      const ok = await loadRazorpayScript();
      if (!ok || !window.Razorpay) {
        setError("Could not load the payment gateway. Check your internet connection.");
        return;
      }

      // 1. Server validates stock + prices, reserves stock and creates a Razorpay order.
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: form,
          items: lines.map((l) => ({ product_id: l.productId, quantity: l.quantity })),
          coupon: coupon.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not start payment");
        return;
      }

      // 2. Open Razorpay Checkout. Payment only succeeds after the server verifies
      //    the signature (and/or the webhook). The handler success callback is not trusted alone.
      setStatus("open");
      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amountPaise,
        currency: data.currency,
        order_id: data.razorpayOrderId,
        name: storeName,
        description: `Order ${data.orderNumber}`,
        prefill: { name: form.customer_name, contact: form.customer_mobile, email: customer?.email ?? "" },
        notes: { order_id: data.orderId },
        theme: { color: "#4a2a1e" },
        method: { upi: true, card: true, netbanking: true, wallet: true },
        handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          setStatus("verifying");
          try {
            const verifyRes = await fetch("/api/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...response, order_id: data.orderId }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.ok) {
              setError("Payment could not be verified. If money was deducted, it will be refunded or confirmed via webhook.");
              return;
            }
            clear();
            toast.success("Payment successful!");
            router.push(`/orders/${data.orderId}?new=1`);
          } catch {
            setError("Could not verify payment. Please check My Orders in a moment.");
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setStatus("idle");
            setError("Payment window closed. Your order is reserved for 30 minutes — you can retry payment from My Orders.");
          },
        },
      });
      rzp.on("payment.failed", (resp: unknown) => {
        const r = resp as { error?: { description?: string } };
        setError(r?.error?.description ?? "Payment failed. Please try again.");
        setStatus("idle");
      });
      rzp.open();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
      setStatus((s) => (s === "creating" ? "idle" : s));
    }
  }

  return (
    <form onSubmit={handlePay} className="grid gap-8 lg:grid-cols-5">
      <div className="space-y-6 lg:col-span-3">
        <section className="card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-semibold text-cocoa-900"><Store className="h-5 w-5 text-cocoa-600" /> Pickup details</h2>
          <p className="mt-1 text-xs text-cocoa-500">Pay online and collect your order from the store. {pickupInstructions}</p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="customer_name">Full name</label>
              <input id="customer_name" required className="input" value={form.customer_name} onChange={(e) => update("customer_name", e.target.value)} placeholder="Your name" />
            </div>
            <div>
              <label className="label" htmlFor="customer_mobile">Mobile number</label>
              <input id="customer_mobile" required inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} className="input" value={form.customer_mobile} onChange={(e) => update("customer_mobile", e.target.value.replace(/\D/g, ""))} placeholder="10-digit mobile" />
            </div>
            <div>
              <label className="label" htmlFor="customer_pincode">PIN code</label>
              <input id="customer_pincode" required inputMode="numeric" pattern="\d{6}" maxLength={6} className="input" value={form.customer_pincode} onChange={(e) => update("customer_pincode", e.target.value.replace(/\D/g, ""))} placeholder="6-digit PIN" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="customer_address">Complete address</label>
              <textarea id="customer_address" required rows={2} className="input" value={form.customer_address} onChange={(e) => update("customer_address", e.target.value)} placeholder="House / street / area" />
            </div>
            <div>
              <label className="label" htmlFor="customer_city">City</label>
              <input id="customer_city" required className="input" value={form.customer_city} onChange={(e) => update("customer_city", e.target.value)} placeholder="City" />
            </div>
            <div>
              <label className="label" htmlFor="coupon">Coupon code (optional)</label>
              <input id="coupon" className="input uppercase" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} placeholder="e.g. SWEET10" />
            </div>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-semibold text-cocoa-900"><ShieldCheck className="h-5 w-5 text-cocoa-600" /> Payment options</h2>
          <p className="mt-1 text-xs text-cocoa-500">Secure payment via Razorpay. Your UPI ID is <span className="font-medium text-cocoa-700">{upiId}</span>.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {PAYMENT_METHODS.map(({ icon: Icon, label, text }) => (
              <div key={label} className="flex items-center gap-3 rounded-xl border border-cocoa-100 bg-cocoa-50/50 p-3">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-white text-cocoa-700"><Icon className="h-4 w-4" /></span>
                <div><p className="text-sm font-semibold text-cocoa-900">{label}</p><p className="text-[11px] text-cocoa-500">{text}</p></div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-cocoa-400">
            On the payment screen, choose UPI, scan the Razorpay QR code with the exact amount, or select Google Pay, PhonePe, Paytm, cards or net banking. Orders are marked paid only after the gateway verifies the payment.
          </p>
        </section>
      </div>

      <aside className="h-fit rounded-2xl border border-cocoa-100 bg-white p-6 shadow-sm lg:sticky lg:top-28 lg:col-span-2">
        <h2 className="font-semibold text-cocoa-900">Order summary</h2>
        <ul className="mt-4 space-y-3">
          {lines.map((l) => (
            <li key={l.productId} className="flex justify-between gap-3 text-sm">
              <span className="text-cocoa-700">{l.name} <span className="text-cocoa-400">× {l.quantity}</span></span>
              <span className="shrink-0 font-medium">{formatINR(l.price * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-between border-t border-cocoa-100 pt-4 text-base font-bold">
          <span>Total payable</span>
          <span>{formatINR(subtotal)}</span>
        </div>
        <p className="mt-1 text-[11px] text-cocoa-400">Final amount (after any valid coupon) is confirmed on the next step.</p>

        {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {status === "verifying" && (
          <p className="mt-4 flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700">
            <CheckCircle2 className="h-4 w-4" /> Verifying your payment...
          </p>
        )}

        <button type="submit" disabled={busy} className="btn-primary mt-5 w-full py-3.5">
          {busy ? "Please wait..." : `Pay ${formatINR(subtotal)} securely`}
        </button>
        <Link href="/cart" className="mt-3 block text-center text-xs font-medium text-cocoa-500 hover:underline">Back to cart</Link>
      </aside>
    </form>
  );
}
