 "use client";

import { useMemo, useState } from "react";
import { Copy, QrCode, Smartphone, X, ShieldCheck } from "lucide-react";

type ManualUpiPaymentProps = {
  /** Use the final server-calculated amount for this order. */
  amount: number;
  upiId?: string;
  payeeName?: string;
  orderId: string;
};

const DEFAULT_UPI_ID = "shubhammaheshwari14@ybl";
const DEFAULT_PAYEE_NAME = "Manoj confectionery Store";

function money(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(value);
}

export default function ManualUpiPayment({
  amount,
  upiId = DEFAULT_UPI_ID,
  payeeName = DEFAULT_PAYEE_NAME,
  orderId,
}: ManualUpiPaymentProps) {
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [launchMessage, setLaunchMessage] = useState("");

  const upiQuery = useMemo(() => {
    const params = new URLSearchParams();
    params.set("pa", upiId);
    params.set("pn", payeeName);
    params.set("am", amount.toFixed(2));
    params.set("cu", "INR");
    params.set("tn", `Manoj Confectionery Order ${orderId}`);
    params.set("tr", orderId);
    return params.toString();
  }, [upiId, payeeName, amount, orderId]);

  const upiUri = `upi://pay?${upiQuery}`;

  // QR contains the same UPI payment URI, with this order's exact amount/reference.
  const qrImageUrl = useMemo(
    () =>
      `https://api.qrserver.com/v1/create-qr-code/?size=420x420&margin=12&data=${encodeURIComponent(upiUri)}`,
    [upiUri]
  );

  async function copyUpiId() {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setLaunchMessage("Copy is unavailable in this browser. You can select the UPI ID and copy it manually.");
    }
  }

  function openUpiApp() {
    setLaunchMessage("");

    const ua = navigator.userAgent || "";
    const isAndroid = /Android/i.test(ua);
    const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);

    // UPI app links are handled by the phone OS, not by a desktop browser.
    if (!isAndroid && !isAppleMobile) {
      setLaunchMessage(
        "UPI apps can only be launched from a supported mobile device. Open this checkout on your Android/iPhone, or use View QR and scan it with your UPI app."
      );
      return;
    }

    if (isAndroid) {
      // Android intent asks the OS to resolve the generic UPI scheme to an
      // installed UPI app. No single app/package is hard-coded.
      const androidIntent =
        `intent://pay?${upiQuery}` +
        "#Intent;scheme=upi;action=android.intent.action.VIEW;" +
        "category=android.intent.category.BROWSABLE;end";
      window.location.href = androidIntent;
      setLaunchMessage(
        "If no app chooser appears, your browser or phone may not have a UPI app registered. Use View QR or copy the UPI ID."
      );
      return;
    }

    // iOS uses the standard UPI URL scheme; availability depends on installed apps.
    window.location.href = upiUri;
    setLaunchMessage(
      "If no UPI app opens, use View QR or copy the UPI ID. App availability depends on your iPhone and installed UPI apps."
    );
  }

  if (!Number.isFinite(amount) || amount <= 0 || !orderId) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Payment details are unavailable. Please refresh the order page or contact the store.
      </div>
    );
  }

  return (
    <>
      <section className="rounded-2xl border border-[#eee5df] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2 text-[#38251f]">
          <ShieldCheck className="h-5 w-5" />
          <h2 className="text-lg font-semibold">Payment options</h2>
        </div>
        <p className="mt-1 text-sm text-[#8b756b]">
          Manual UPI payment. Your order remains pending until the store verifies the payment.
        </p>

        <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 p-4">
          <div className="flex items-center gap-2 font-semibold text-emerald-900">
            <Smartphone className="h-5 w-5" />
            UPI — Available
          </div>
          <p className="mt-2 break-all text-sm text-emerald-900">
            UPI ID: <strong>{upiId}</strong>
          </p>
          <button
            type="button"
            onClick={copyUpiId}
            className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#e7ddd7] bg-white px-4 py-2.5 text-sm font-semibold text-[#4a2a1e] hover:bg-[#faf7f5]"
          >
            <Copy className="h-4 w-4" />
            {copied ? "Copied!" : "Copy UPI ID"}
          </button>
          <div className="mt-3 border-t border-emerald-100 pt-3">
            <p className="text-sm font-medium text-emerald-950">
              Amount to pay: {money(amount)}
            </p>
            <p className="mt-1 text-xs text-emerald-800">Order reference: {orderId}</p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={openUpiApp}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#4a2a1e] px-4 py-3 text-center text-sm font-semibold text-white hover:bg-[#392017]"
          >
            <Smartphone className="h-4 w-4" />
            Open UPI app
          </button>
          <button
            type="button"
            onClick={() => {
              setLaunchMessage("");
              setShowQr(true);
            }}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#e7ddd7] bg-white px-4 py-3 text-sm font-semibold text-[#4a2a1e] hover:bg-[#faf7f5]"
          >
            <QrCode className="h-4 w-4" />
            View QR
          </button>
        </div>

        {launchMessage && (
          <p role="status" className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">
            {launchMessage}
          </p>
        )}

        <div className="mt-4 rounded-lg bg-[#faf7f5] p-3 text-xs leading-5 text-[#8b756b]">
          On a supported phone, Open UPI app asks Android/iOS to open an installed UPI app
          with the payee and exact amount pre-filled where supported. The customer must
          verify the details and authorize payment using their own UPI PIN.
        </div>
      </section>

      {showQr && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upi-qr-title"
          onClick={() => setShowQr(false)}
        >
          <div
            className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-black p-5 text-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close QR"
              onClick={() => setShowQr(false)}
              className="absolute right-3 top-3 rounded-full p-2 text-white/80 hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="pt-3 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#6739b7] text-2xl font-bold">
                पे
              </div>
              <h3 id="upi-qr-title" className="mt-3 text-2xl font-bold">PhonePe</h3>
              <p className="mt-2 text-lg font-bold tracking-wide text-[#c49aff]">
                ACCEPTED HERE
              </p>
              <p className="mt-3 text-sm text-white/90">Scan &amp; Pay Using Any UPI App</p>
            </div>

            <div className="mx-auto mt-5 rounded-xl bg-white p-2">
              <img
                src={qrImageUrl}
                alt={`UPI QR code to pay ${money(amount)} for order ${orderId}`}
                className="mx-auto aspect-square w-full max-w-[300px] object-contain"
              />
            </div>

            <div className="mt-4 text-center">
              <p className="text-xl font-bold">{money(amount)}</p>
              <p className="mt-1 break-all text-xs text-white/75">{upiId}</p>
              <p className="mt-4 text-base font-semibold">{payeeName}</p>
              <p className="mt-1 text-xs text-white/60">Order {orderId}</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
