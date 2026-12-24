"use client";

import Link from "next/link";
import Image from "next/image";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/components/cart/CartProvider";
import { formatINR } from "@/lib/utils";

export function CartView({ storeName, minOrder }: { storeName: string; minOrder: number }) {
  const { lines, count, subtotal, savings, setQuantity, remove, clear } = useCart();

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <ShoppingBag className="mx-auto h-14 w-14 text-cocoa-300" />
        <h1 className="mt-5 font-display text-2xl font-bold text-cocoa-900">Your cart is empty</h1>
        <p className="mt-2 text-sm text-cocoa-500">Browse {storeName} and add something sweet.</p>
        <Link href="/products" className="btn-primary mt-6">Continue shopping</Link>
      </div>
    );
  }

  const belowMin = minOrder > 0 && subtotal < minOrder;

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <section className="lg:col-span-2">
        <div className="flex items-center justify-between">
          <h1 className="section-title">Shopping cart <span className="text-base font-medium text-cocoa-400">({count} item{count === 1 ? "" : "s"})</span></h1>
          <button
            onClick={() => {
              if (confirm("Remove all items from your cart?")) {
                clear();
                toast("Cart cleared");
              }
            }}
            className="text-sm font-medium text-cocoa-500 hover:text-red-600"
          >
            Clear cart
          </button>
        </div>

        <ul className="mt-6 divide-y divide-cocoa-100 overflow-hidden rounded-2xl border border-cocoa-100 bg-white">
          {lines.map((l) => (
            <li key={l.productId} className="flex gap-4 p-4 sm:p-5">
              <Link href={`/products/${l.slug}`} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-cocoa-50 sm:h-24 sm:w-24">
                {l.image ? (
                  <Image src={l.image} alt={l.name} fill sizes="96px" className="object-cover" />
                ) : (
                  <span className="grid h-full w-full place-items-center font-display text-2xl text-cocoa-300">{l.name.slice(0, 1)}</span>
                )}
              </Link>

              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex justify-between gap-3">
                  <div className="min-w-0">
                    {l.brand && <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-600">{l.brand}</p>}
                    <p className="truncate font-semibold text-cocoa-900">{l.name}</p>
                    {l.weight && <p className="text-xs text-cocoa-400">{l.weight}</p>}
                  </div>
                  <p className="shrink-0 font-bold text-cocoa-900">{formatINR(l.price * l.quantity)}</p>
                </div>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center rounded-lg border border-cocoa-200">
                      <button onClick={() => setQuantity(l.productId, l.quantity - 1)} className="grid h-8 w-8 place-items-center" aria-label="Decrease">
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-9 text-center text-sm font-bold">{l.quantity}</span>
                      <button
                        onClick={() => {
                          if (l.quantity >= l.stock) toast.error(`Only ${l.stock} available`);
                          else setQuantity(l.productId, l.quantity + 1);
                        }}
                        className="grid h-8 w-8 place-items-center"
                        aria-label="Increase"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="text-xs text-cocoa-400">{formatINR(l.price)} each</span>
                  </div>
                  <button onClick={() => remove(l.productId)} className="inline-flex items-center gap-1 text-xs font-medium text-cocoa-500 hover:text-red-600">
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <Link href="/products" className="mt-5 inline-block text-sm font-semibold text-cocoa-700 hover:underline">← Continue shopping</Link>
      </section>

      <aside className="h-fit rounded-2xl border border-cocoa-100 bg-white p-6 shadow-sm lg:sticky lg:top-40">
        <h2 className="font-semibold text-cocoa-900">Order summary</h2>
        <dl className="mt-4 space-y-2.5 text-sm">
          <div className="flex justify-between text-cocoa-600"><dt>Subtotal</dt><dd>{formatINR(subtotal + savings)}</dd></div>
          {savings > 0 && (
            <div className="flex justify-between text-emerald-700"><dt>You save</dt><dd>− {formatINR(savings)}</dd></div>
          )}
          <div className="flex justify-between text-cocoa-600"><dt>Pickup</dt><dd>Free</dd></div>
        </dl>
        <div className="mt-4 flex justify-between border-t border-cocoa-100 pt-4 text-base font-bold text-cocoa-900">
          <span>Grand total</span>
          <span>{formatINR(subtotal)}</span>
        </div>
        {belowMin && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Minimum order is {formatINR(minOrder)}. Add {formatINR(minOrder - subtotal)} more to checkout.
          </p>
        )}
        <Link
          href={belowMin ? "#" : "/checkout"}
          aria-disabled={belowMin}
          onClick={(e) => belowMin && e.preventDefault()}
          className={`mt-5 w-full ${belowMin ? "btn-primary pointer-events-none opacity-50" : "btn-primary"}`}
        >
          Proceed to checkout
        </Link>
        <p className="mt-3 text-center text-[11px] text-cocoa-400">Stock is reserved only after you check out.</p>
      </aside>
    </div>
  );
}
