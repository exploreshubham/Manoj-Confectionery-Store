"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, Minus, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { useCart, type CartLine } from "@/components/cart/CartProvider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type ProductLine = Omit<CartLine, "quantity">;

export function ProductPurchasePanel({ product }: { product: ProductLine }) {
  const { add, quantityOf } = useCart();
  const [qty, setQty] = useState(1);
  const [wishlisted, setWishlisted] = useState(false);
  const [busy, setBusy] = useState(false);
  const inCart = quantityOf(product.productId);
  const out = product.stock <= 0;
  const max = Math.max(1, product.stock);

  function handleAdd() {
    if (out) return;
    add(product, qty);
    toast.success(`${product.name} added to cart`);
  }

  async function toggleWishlist() {
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please log in to use your wishlist");
        return;
      }
      if (wishlisted) {
        await supabase.from("wishlist_items").delete().eq("customer_id", user.id).eq("product_id", product.productId);
        setWishlisted(false);
        toast("Removed from wishlist");
      } else {
        const { error } = await supabase.from("wishlist_items").insert({ customer_id: user.id, product_id: product.productId });
        if (error) toast.error("Could not update wishlist");
        else {
          setWishlisted(true);
          toast.success("Added to wishlist");
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-7 space-y-4">
      <div className="flex items-center gap-4">
        <span className="text-sm font-medium text-cocoa-700">Quantity</span>
        <div className="inline-flex items-center rounded-xl border border-cocoa-200 bg-white">
          <button onClick={() => setQty((n) => Math.max(1, n - 1))} disabled={out || qty <= 1} className="grid h-10 w-10 place-items-center disabled:opacity-40" aria-label="Decrease quantity">
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-12 text-center text-sm font-bold">{qty}</span>
          <button onClick={() => setQty((n) => Math.min(max, n + 1))} disabled={out || qty >= max} className="grid h-10 w-10 place-items-center disabled:opacity-40" aria-label="Increase quantity">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        {!out && product.stock <= 5 && <span className="text-xs font-medium text-amber-600">Only {product.stock} left!</span>}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button onClick={handleAdd} disabled={out} className="btn-primary flex-1 py-3.5">
          <ShoppingBag className="h-5 w-5" /> {out ? "Out of Stock" : "Add to Cart"}
        </button>
        <button onClick={toggleWishlist} disabled={busy} className="btn-secondary py-3.5" aria-label="Toggle wishlist">
          <Heart className={`h-5 w-5 ${wishlisted ? "fill-berry text-berry" : ""}`} /> Wishlist
        </button>
      </div>

      {inCart > 0 && (
        <p className="text-sm text-cocoa-600">
          {inCart} already in your cart.{" "}
          <Link href="/cart" className="font-semibold text-cocoa-900 underline">Go to cart</Link>
        </p>
      )}
    </div>
  );
}
