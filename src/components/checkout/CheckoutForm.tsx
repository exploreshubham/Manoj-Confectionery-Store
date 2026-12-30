"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CheckCircle2,
  Copy,
  CreditCard,
  QrCode,
  ShieldCheck,
  Smartphone,
  Store,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/components/cart/CartProvider";
import { formatINR } from "@/lib/utils";

interface CheckoutProps {
  customer: {
    name: string;
    email: string | null;
    mobile: string | null;
    address: string | null;
    city: string | null;
    pincode: string | null;
  } | null;
  loggedIn: boolean;
  upiId: string;
  storeName: string;
  pickupInstructions: string;
}

interface CreatedOrder {
  id: string;
  number: string;
  amount: number;
}

function buildUpiUri(upiId: string, payeeName: string, order: CreatedOrder) {
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: order.amount.toFixed(2),
    cu: "INR",
    tn: `Manoj Confectionery Order ${order.number}`,
    tr: order.number,
  });

  return `upi://pay?${params.toString()}`;
}

function buildQrImageUrl(upiUri: string) {
  // QR contains the exact UPI payment URI, including amount and order reference.
  return `https://api.qrserver.com/v1/create-qr-code/?size=480x480&margin=12&data=${encodeURIComponent(upiUri)}`;
}

export function CheckoutForm({
  customer,
  loggedIn,
  upiId,
  storeName,
  pickupInstructions,
}: CheckoutProps) {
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
  const [order, setOrder] = useState<CreatedOrder | null>(null);
  const [utr, setUtr] = useState("");
  const [showQr, setShowQr] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);

  const upiUri = useMemo(
    () => (order ? buildUpiUri(upiId, "Manoj confectionery Store", order) : ""),
    [order, upiId]
  );

  const qrImageUrl = useMemo(
    () => (upiUri ? buildQrImageUrl(upiUri) : ""),
    [upiUri]
  );

  useEffect(() => {
    if (!loggedIn) router.replace("/login?next=/checkout");
  }, [loggedIn, router]);

  useEffect(() => {
    if (!showQr) setQrError(false);
  }, [showQr]);

  if (!loggedIn) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Please log in to checkout</h1>
        <Link href="/login?next=/checkout" className="btn-primary mt-5">
          Log in
        </Link>
      </div>
    );
  }

  if (lines.length === 0 && !order) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Your cart is empty</h1>
        <Link href="/products" className="btn-primary mt-5">
          Browse products
        </Link>
      </div>
    );
  }

  function update(
    field: keyof typeof form,
    value: string
  ) {
    setForm((current) => ({ ...current, [field]: value }));
    setError(null);
  }

  async function copyUpiId() {
    try {
      await navigator.clipboard.writeText(upiId);
      toast.success("UPI ID copied");
    } catch {
      toast.error("Could not copy UPI ID. Please copy it manually.");
    }
  }

  async function createOrder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;

    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: form,
          items: lines.map((line) => ({
            product_id: line.productId,
            quantity: line.quantity,
          })),
          coupon: coupon.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? "Order could not be created");
      }

      const finalAmount = Number(data.amount);
      if (!data.orderId || !data.orderNumber || !Number.isFinite(finalAmount) || finalAmount <= 0) {
        throw new Error("The server returned invalid order payment details. Please try again.");
      }

      // Amount comes from the server-created database order, never from the browser cart.
      setOrder({
        id: String(data.orderId),
        number: String(data.orderNumber),
        amount: finalAmount,
      });
      toast.success("Order created. Pay using UPI and submit your UTR.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function submitUtr(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!order || busy) return;

    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/payments/submit-upi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          utr: utr.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? "Could not submit transaction reference");
      }

      clear();
      toast.success("UTR submitted. Store will verify your payment.");
      router.push(`/orders/${order.id}?new=1`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit UTR");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-5">
      <div className="space-y-6 lg:col-span-3">
        <section className="card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-semibold text-cocoa-900">
            <Store className="h-5 w-5" />
            Pickup details
          </h2>
          <p className="mt-1 text-xs text-cocoa-500">{pickupInstructions}</p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {(
              [
                ["customer_name", "Full name"],
                ["customer_mobile", "Mobile number"],
                ["customer_pincode", "PIN code"],
                ["customer_address", "Complete address"],
                ["customer_city", "City"],
              ] as const
            ).map(([key, label]) => (
              <div
                key={key}
                className={
                  key === "customer_name" || key === "customer_address"
                    ? "sm:col-span-2"
                    : ""
                }
              >
                <label className="label" htmlFor={key}>
                  {label}
                </label>
                {key === "customer_address" ? (
                  <textarea
                    id={key}
                    required
                    rows={2}
                    className="input"
                    value={form[key]}
                    onChange={(event) => update(key, event.target.value)}
                  />
                ) : (
                  <input
                    id={key}
                    required
                    className="input"
                    inputMode={
                      key === "customer_mobile" || key === "customer_pincode"
                        ? "numeric"
                        : "text"
                    }
                    maxLength={
                      key === "customer_mobile"
                        ? 10
                        : key === "customer_pincode"
                          ? 6
                          : undefined
                    }
                    value={form[key]}
                    onChange={(event) =>
                      update(
                        key,
                        key === "customer_mobile" || key === "customer_pincode"
                          ? event.target.value.replace(/\D/g, "")
                          : event.target.value
                      )
                    }
                  />
                )}
              </div>
            ))}

            <div>
              <label className="label" htmlFor="coupon">
                Coupon code (optional)
              </label>
              <input
                id="coupon"
                className="input uppercase"
                value={coupon}
                onChange={(event) => setCoupon(event.target.value.toUpperCase())}
                placeholder="Enter coupon code"
              />
            </div>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-semibold text-cocoa-900">
            <ShieldCheck className="h-5 w-5" />
            Payment options
          </h2>
          <p className="mt-1 text-xs text-cocoa-500">
            Manual UPI payment. Your payment will remain pending until the store verifies it.
          </p>

          <div className="mt-4 rounded-xl border border-green-200 bg-green-50 p-4">
            <div className="flex items-center gap-2 font-semibold text-green-900">
              <Smartphone className="h-5 w-5" />
              UPI — Available
            </div>
            <p className="mt-2 break-all text-sm text-green-900">
              UPI ID: <strong>{upiId}</strong>
            </p>
            <button
              type="button"
              className="btn-secondary mt-3"
              onClick={copyUpiId}
            >
              <Copy className="mr-2 h-4 w-4" />
              Copy UPI ID
            </button>

            {order && (
              <div className="mt-3 border-t border-green-200 pt-3 text-sm text-green-950">
                <p>
                  Amount to pay:{" "}
                  <strong className="text-base">{formatINR(order.amount)}</strong>
                </p>
                <p className="mt-1 text-xs">Order reference: {order.number}</p>
              </div>
            )}
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <a
              href={order ? upiUri : undefined}
              onClick={(event) => {
                if (!order) {
                  event.preventDefault();
                  toast.error("Create your order first");
                }
              }}
              aria-disabled={!order}
              className={`btn-primary flex items-center justify-center gap-2 text-center ${
                !order ? "pointer-events-none opacity-50" : ""
              }`}
            >
              <Smartphone className="h-4 w-4" />
              Open UPI app
            </a>

            <button
              type="button"
              className="btn-secondary flex items-center justify-center gap-2"
              disabled={!order}
              onClick={() => setShowQr(true)}
            >
              <QrCode className="h-4 w-4" />
              View QR
            </button>
          </div>

          {order && (
            <p className="mt-3 text-xs leading-5 text-cocoa-500">
              Open UPI app sends a standard UPI payment request with the store UPI ID,
              exact order amount and order reference pre-filled. Your phone will show
              compatible UPI apps if supported by its operating system. Select an app,
              verify the payee and amount, and authorize payment yourself using your UPI PIN.
            </p>
          )}

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {[
              { icon: CreditCard, label: "Cards", desc: "Coming Soon" },
              { icon: Banknote, label: "Net Banking", desc: "Coming Soon" },
            ].map(({ icon: Icon, label, desc }) => (
              <div
                key={label}
                className="flex items-center gap-3 rounded-xl border border-cocoa-100 bg-cocoa-50 p-3 opacity-50"
              >
                <Icon className="h-5 w-5" />
                <div>
                  <p className="text-sm font-semibold">{label}</p>
                  <p className="text-xs">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <aside className="card h-fit p-5 lg:col-span-2">
        <h2 className="font-semibold text-cocoa-900">Order summary</h2>
        <div className="mt-3 space-y-2 text-sm">
          {lines.map((line) => (
            <div key={line.productId} className="flex justify-between gap-3">
              <span>
                {line.name} × {line.quantity}
              </span>
              <span>{formatINR(line.price * line.quantity)}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex justify-between border-t border-cocoa-100 pt-3">
          <span>{order ? "Order total" : "Cart subtotal"}</span>
          <strong>{formatINR(order?.amount ?? subtotal)}</strong>
        </div>

        {order && (
          <div className="mt-3 rounded-lg bg-green-50 p-3 text-sm text-green-900">
            <p className="font-semibold">Order {order.number} created</p>
            <p className="mt-1">Pay exactly {formatINR(order.amount)} using the UPI options.</p>
            <p className="mt-1 text-xs">
              The final amount is calculated and validated by the server, including any valid coupon.
            </p>
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        {!order ? (
          <button
  type="button"
  onClick={(e) => {
  e.preventDefault();
  const form = e.currentTarget.form;
  if (form) {
    form.requestSubmit();
  }
}}
  disabled={busy || lines.length === 0}
  className="btn-primary mt-5 w-full py-3.5"
>
            {busy ? "Creating order..." : "Continue to UPI payment"}
          </button>
        ) : (
          <div className="mt-4">
            <form onSubmit={submitUtr}>
              <label className="label" htmlFor="utr">
                UPI UTR / Transaction reference
              </label>
              <input
                id="utr"
                required
                minLength={8}
                maxLength={30}
                className="input"
                value={utr}
                onChange={(event) =>
                  setUtr(event.target.value.replace(/\s/g, ""))
                }
                placeholder="Enter transaction reference"
              />
              <button
                disabled={busy || utr.trim().length < 8}
                className="btn-primary mt-3 w-full"
              >
                {busy ? "Submitting..." : "Submit payment reference"}
              </button>
            </form>
          </div>
        )}

        <p className="mt-3 text-center text-[11px] text-cocoa-500">
          <CheckCircle2 className="mr-1 inline h-3 w-3" />
          Payment is confirmed only after store verification.
        </p>
        <Link
          href="/cart"
          className="mt-3 block text-center text-xs font-medium text-cocoa-500 hover:underline"
        >
          Back to cart
        </Link>
      </aside>

      {showQr && order && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upi-qr-title"
          onClick={() => setShowQr(false)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-3xl bg-[#080808] p-5 text-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close QR code"
              onClick={() => setShowQr(false)}
              className="absolute right-3 top-3 rounded-full p-2 text-white/80 hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="pt-3 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#6739b7] text-3xl font-bold">
                पे
              </div>
              <h3 id="upi-qr-title" className="mt-3 text-2xl font-bold">
                PhonePe
              </h3>
              <p className="mt-2 text-lg font-bold tracking-wide text-[#c49aff]">
                ACCEPTED HERE
              </p>
              <p className="mt-3 text-sm text-white/90">
                Scan &amp; Pay Using Any UPI App
              </p>
            </div>

            <div className="mx-auto mt-5 flex min-h-[280px] items-center justify-center rounded-xl bg-white p-2">
              {qrError ? (
                <div className="px-4 py-8 text-center text-sm text-red-700">
                  QR code could not be loaded. Please check your internet connection
                  or use Open UPI app.
                </div>
              ) : (
                <img
                  src={qrImageUrl}
                  alt={`UPI QR code for ${formatINR(order.amount)} order ${order.number}`}
                  className="aspect-square w-full max-w-[320px] object-contain"
                  onError={() => setQrError(true)}
                />
              )}
            </div>

            <div className="mt-4 text-center">
              <p className="text-2xl font-bold">{formatINR(order.amount)}</p>
              <p className="mt-1 break-all text-xs text-white/75">{upiId}</p>
              <p className="mt-4 text-base font-semibold">Manoj confectionery Store</p>
              <p className="mt-1 text-xs text-white/60">
                Order {order.number}
              </p>
              <p className="mt-4 text-[11px] leading-5 text-white/60">
                Confirm the payee and exact amount in your UPI app before authorizing payment.
                Payment remains pending until the store verifies your UTR.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}