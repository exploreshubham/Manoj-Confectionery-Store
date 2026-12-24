"use client";

import Image from "next/image";
import Link from "next/link";
import { ShoppingBag, Star } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/components/cart/CartProvider";
import { formatINR, productImage } from "@/lib/utils";
import type { Product } from "@/types";

export function ProductCard({ product }: { product: Product }) {
  const { add } = useCart();
  const img = productImage(product);
  const out = product.stock_quantity <= 0;
  const low = !out && product.stock_quantity <= 5;
  const discount = Math.round(Number(product.discount_percent) || 0);

  function handleAdd() {
    if (out) return;
    add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      brand: product.brands?.name ?? null,
      image: img,
      mrp: Number(product.mrp),
      price: Number(product.selling_price),
      stock: product.stock_quantity,
      weight: product.weight,
    });
    toast.success(`${product.name} added to cart`);
  }

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-2xl border border-cocoa-100 bg-white transition-all duration-300 hover:-translate-y-0.5 hover:shadow-soft">
      <Link href={`/products/${product.slug}`} className="relative block aspect-square overflow-hidden bg-cocoa-50">
        {img ? (
          <Image
            src={img}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-cocoa-100 to-cocoa-200 font-display text-3xl text-cocoa-400">
            {product.name.slice(0, 1)}
          </div>
        )}
        {discount > 0 && !out && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-berry px-2 py-0.5 text-[11px] font-bold text-white shadow">
            {discount}% OFF
          </span>
        )}
        {out && (
          <span className="absolute inset-0 grid place-items-center bg-white/70 text-sm font-bold uppercase tracking-wider text-cocoa-800">
            Out of Stock
          </span>
        )}
        {low && (
          <span className="absolute bottom-2 left-2.5 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
            Only {product.stock_quantity} left
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        {product.brands?.name && (
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-600">{product.brands.name}</p>
        )}
        <Link href={`/products/${product.slug}`} className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-cocoa-900 hover:text-cocoa-600">
          {product.name}
        </Link>
        {product.weight && <p className="mt-0.5 text-xs text-cocoa-400">{product.weight}</p>}

        {product.rating_count > 0 && (
          <div className="mt-1.5 flex items-center gap-1 text-xs text-cocoa-500">
            <Star className="h-3 w-3 fill-gold-500 text-gold-500" />
            {Number(product.rating_avg).toFixed(1)} <span className="text-cocoa-300">({product.rating_count})</span>
          </div>
        )}

        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div className="min-w-0">
            <p className="text-base font-bold text-cocoa-900">{formatINR(product.selling_price)}</p>
            {Number(product.mrp) > Number(product.selling_price) && (
              <p className="text-xs text-cocoa-400 line-through">{formatINR(product.mrp)}</p>
            )}
          </div>
          <button
            onClick={handleAdd}
            disabled={out}
            aria-label={`Add ${product.name} to cart`}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cocoa-800 text-white transition hover:bg-cocoa-900 active:scale-95 disabled:cursor-not-allowed disabled:bg-cocoa-200"
          >
            <ShoppingBag className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
