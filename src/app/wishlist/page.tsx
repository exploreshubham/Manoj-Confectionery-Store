import Link from "next/link";
import { redirect } from "next/navigation";
import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { ProductCard } from "@/components/store/ProductCard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCategories, getStoreSettings } from "@/lib/data/catalog";
import type { Product } from "@/types";

export const metadata = { title: "Wishlist" };
export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/wishlist");

  const [categories, settings] = await Promise.all([getCategories(), getStoreSettings()]);
  const { data } = await supabase
    .from("wishlist_items")
    .select("product_id, products(id, name, slug, description, category_id, brand_id, mrp, selling_price, discount_percent, sku, barcode, weight, stock_quantity, low_stock_threshold, is_featured, is_active, rating_avg, rating_count, sold_count, created_at, categories(id,name,slug), brands(id,name), product_images(id,product_id,url,alt,sort_order,is_primary))")
    .order("created_at", { ascending: false });
  const products = ((data ?? []) as unknown as { products: Product | null }[]).map((r) => r.products).filter((p): p is Product => !!p && p.is_active);

  return (
    <>
      <Header storeName={settings?.store_name ?? "Manoj Confectionery Store"} categories={categories} user={{ email: user.email ?? null, name: null }} />
      <main className="container-x py-10">
        <h1 className="section-title">My wishlist</h1>
        {products.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-cocoa-200 bg-white p-12 text-center">
            <p className="font-semibold text-cocoa-800">Your wishlist is empty</p>
            <p className="mt-1 text-sm text-cocoa-500">Tap the heart on any product to save it here.</p>
            <Link href="/products" className="btn-primary mt-5">Browse products</Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </main>
      <Footer settings={settings} />
    </>
  );
}
