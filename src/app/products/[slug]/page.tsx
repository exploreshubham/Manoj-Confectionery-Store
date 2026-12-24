import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { ProductCard } from "@/components/store/ProductCard";
import { ProductPurchasePanel } from "@/components/store/ProductPurchasePanel";
import { ReviewForm } from "@/components/store/ReviewForm";
import { StarRating } from "@/components/store/StarRating";
import { getCategories, getProductBySlug, getProducts, getStoreSettings } from "@/lib/data/catalog";
import { getCurrentCustomer } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [categories, settings, user, related] = await Promise.all([
    getCategories(),
    getStoreSettings(),
    getCurrentCustomer(),
    product.category_id
      ? getProducts({ limit: 9 }).then((list) => list.filter((p) => p.category_id === product.category_id && p.id !== product.id).slice(0, 4))
      : Promise.resolve([]),
  ]);

  const supabase = await createSupabaseServerClient();
  const { data: reviewData } = await supabase
    .from("product_reviews")
    .select("id, rating, comment, created_at, customers(full_name)")
    .eq("product_id", product.id)
    .eq("is_visible", true)
    .order("created_at", { ascending: false })
    .limit(20);
  const reviews = (reviewData ?? []) as unknown as { id: string; rating: number; comment: string | null; created_at: string; customers: { full_name: string } | null }[];

  const inStock = product.stock_quantity > 0;
  const discount = Math.round(Number(product.discount_percent) || 0);

  return (
    <>
      <Header storeName={settings?.store_name ?? "Manoj Confectionery Store"} categories={categories} user={user} />

      <main className="container-x py-8 sm:py-12">
        <nav className="mb-6 text-xs text-cocoa-500">
          <Link href="/" className="hover:text-cocoa-800">Home</Link> /{" "}
          {product.categories && (
            <>
              <Link href={`/category/${product.categories.slug}`} className="hover:text-cocoa-800">{product.categories.name}</Link> /{" "}
            </>
          )}
          <span className="text-cocoa-800">{product.name}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
          <ProductGallery images={product.product_images ?? []} name={product.name} />

          <div>
            {product.brands?.name && (
              <p className="text-xs font-bold uppercase tracking-widest text-gold-600">{product.brands.name}</p>
            )}
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-cocoa-900 sm:text-4xl">{product.name}</h1>

            {product.rating_count > 0 && (
              <div className="mt-3 flex items-center gap-2">
                <StarRating value={Number(product.rating_avg)} size="sm" />
                <span className="text-sm text-cocoa-500">{Number(product.rating_avg).toFixed(1)} · {product.rating_count} review{product.rating_count === 1 ? "" : "s"}</span>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-bold text-cocoa-900">₹{Number(product.selling_price).toFixed(2)}</span>
              {Number(product.mrp) > Number(product.selling_price) && (
                <>
                  <span className="text-lg text-cocoa-400 line-through">₹{Number(product.mrp).toFixed(2)}</span>
                  <span className="rounded-full bg-berry px-2.5 py-1 text-xs font-bold text-white">{discount}% OFF</span>
                </>
              )}
            </div>
            <p className="mt-1 text-xs text-cocoa-500">Inclusive of all taxes</p>

            {product.description && (
              <p className="mt-5 leading-relaxed text-cocoa-700">{product.description}</p>
            )}

            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 rounded-2xl border border-cocoa-100 bg-white p-5 text-sm">
              <div><dt className="text-cocoa-500">Brand</dt><dd className="font-medium text-cocoa-900">{product.brands?.name ?? "—"}</dd></div>
              <div><dt className="text-cocoa-500">Category</dt><dd className="font-medium text-cocoa-900">{product.categories?.name ?? "—"}</dd></div>
              <div><dt className="text-cocoa-500">Net quantity</dt><dd className="font-medium text-cocoa-900">{product.weight ?? "—"}</dd></div>
              <div><dt className="text-cocoa-500">SKU</dt><dd className="font-medium text-cocoa-900">{product.sku ?? "—"}</dd></div>
              <div>
                <dt className="text-cocoa-500">Availability</dt>
                <dd className={`font-medium ${inStock ? "text-emerald-700" : "text-red-600"}`}>
                  {inStock ? `In stock (${product.stock_quantity} available)` : "Out of stock"}
                </dd>
              </div>
              <div><dt className="text-cocoa-500">MRP</dt><dd className="font-medium text-cocoa-900">₹{Number(product.mrp).toFixed(2)}</dd></div>
            </dl>

            <ProductPurchasePanel
              product={{
                productId: product.id,
                slug: product.slug,
                name: product.name,
                brand: product.brands?.name ?? null,
                image: product.product_images?.find((i) => i.is_primary)?.url ?? product.product_images?.[0]?.url ?? null,
                mrp: Number(product.mrp),
                price: Number(product.selling_price),
                stock: product.stock_quantity,
                weight: product.weight,
              }}
            />

            {settings?.pickup_instructions && (
              <p className="mt-5 rounded-xl bg-cocoa-50 px-4 py-3 text-xs leading-relaxed text-cocoa-600">
                <strong className="text-cocoa-800">Store pickup:</strong> {settings.pickup_instructions}
              </p>
            )}
          </div>
        </div>

        {/* REVIEWS */}
        <section className="mt-16">
          <h2 className="section-title">Customer reviews</h2>
          {reviews.length === 0 ? (
            <p className="mt-4 text-sm text-cocoa-500">No reviews yet. Be the first to share your experience.</p>
          ) : (
            <ul className="mt-5 space-y-4">
              {reviews.map((r) => (
                <li key={r.id} className="card p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-cocoa-900">{r.customers?.full_name || "Customer"}</p>
                    <span className="text-xs text-cocoa-400">{formatDate(r.created_at, false)}</span>
                  </div>
                  <StarRating value={r.rating} size="sm" />
                  {r.comment && <p className="mt-2 text-sm text-cocoa-700">{r.comment}</p>}
                </li>
              ))}
            </ul>
          )}
          {user && <ReviewForm productId={product.id} loggedIn />}
          {!user && (
            <p className="mt-5 text-sm text-cocoa-500">
              <Link href="/login" className="font-semibold text-cocoa-800 underline">Log in</Link> to write a review.
            </p>
          )}
        </section>

        {related.length > 0 && (
          <section className="mt-16">
            <h2 className="section-title">You may also like</h2>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
              {related.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>
        )}
      </main>

      <Footer settings={settings} />
    </>
  );
}

function ProductGallery({ images, name }: { images: { id: string; url: string; alt: string | null }[]; name: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  const first = images[0];
  return (
    <div className="space-y-3">
      <div className="aspect-square overflow-hidden rounded-3xl border border-cocoa-100 bg-white">
        {first ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={first.url} alt={first.alt ?? name} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full w-full place-items-center bg-gradient-to-br from-cocoa-100 to-cocoa-200 font-display text-7xl text-cocoa-400">
            {name.slice(0, 1)}
          </div>
        )}
      </div>
      {images.length > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {images.slice(0, 5).map((img) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={img.id} src={img.url} alt={img.alt ?? name} className="aspect-square rounded-xl border border-cocoa-100 object-cover" />
          ))}
        </div>
      )}
    </div>
  );
}
