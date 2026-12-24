import { Suspense } from "react";
import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { ProductCard } from "@/components/store/ProductCard";
import { SortSelect } from "@/components/store/SortSelect";
import { getCategories, getProducts, getStoreSettings } from "@/lib/data/catalog";
import { getCurrentCustomer } from "@/lib/auth/session";

type SearchParams = Promise<{ search?: string; sort?: string; featured?: string }>;

export async function ProductsView({ searchParams, categorySlug }: { searchParams: SearchParams; categorySlug?: string }) {
  const sp = await searchParams;
  const sort = (["price_asc", "price_desc", "popular", "newest"] as const).find((s) => s === sp.sort);
  const [categories, products, settings, user] = await Promise.all([
    getCategories(),
    getProducts({ category: categorySlug, search: sp.search, sort, featured: sp.featured === "1" }),
    getStoreSettings(),
    getCurrentCustomer(),
  ]);
  const currentCat = categories.find((c) => c.slug === categorySlug);
  const title = currentCat?.name ?? (sp.search ? `Results for “${sp.search}”` : sp.featured === "1" ? "Featured products" : "All products");

  return (
    <>
      <Header storeName={settings?.store_name ?? "Manoj Confectionery Store"} categories={categories} user={user} />
      <main className="container-x py-10">
        <nav className="mb-4 text-xs text-cocoa-500">
          <a href="/" className="hover:text-cocoa-800">Home</a> / <a href="/products" className="hover:text-cocoa-800">Products</a>
          {currentCat && <> / <span className="text-cocoa-800">{currentCat.name}</span></>}
        </nav>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="section-title">{title}</h1>
            <p className="mt-1 text-sm text-cocoa-500">{products.length} item{products.length === 1 ? "" : "s"}</p>
          </div>
          <Suspense>
            <SortSelect current={sort ?? "newest"} />
          </Suspense>
        </div>

        <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-1">
          <a href="/products" className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium ${!categorySlug ? "bg-cocoa-800 text-white" : "bg-white text-cocoa-700 ring-1 ring-cocoa-200"}`}>All</a>
          {categories.map((c) => (
            <a key={c.id} href={`/category/${c.slug}`} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium ${c.slug === categorySlug ? "bg-cocoa-800 text-white" : "bg-white text-cocoa-700 ring-1 ring-cocoa-200"}`}>
              {c.name}
            </a>
          ))}
        </div>

        {products.length === 0 ? (
          <div className="mt-16 rounded-2xl border border-dashed border-cocoa-200 bg-white p-12 text-center">
            <p className="font-semibold text-cocoa-800">No products found</p>
            <p className="mt-1 text-sm text-cocoa-500">Try a different search or browse all categories.</p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </main>
      <Footer settings={settings} />
    </>
  );
}
