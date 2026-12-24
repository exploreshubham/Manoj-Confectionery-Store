import Link from "next/link";
import { ArrowRight, Megaphone, Sparkles, Truck, ShieldCheck, Store } from "lucide-react";
import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { ProductCard } from "@/components/store/ProductCard";
import {
  getActiveAdvertisements,
  getActiveAnnouncements,
  getCategories,
  getProducts,
  getStoreSettings,
} from "@/lib/data/catalog";
import { getCurrentCustomer } from "@/lib/auth/session";

export const revalidate = 60;

export default async function HomePage() {
  const [categories, featured, bestSellers, newArrivals, discounted, ads, announcements, settings, user] = await Promise.all([
    getCategories(),
    getProducts({ featured: true, limit: 8 }),
    getProducts({ sort: "popular", limit: 8 }),
    getProducts({ sort: "newest", limit: 8 }),
    getProducts({ sort: "price_asc", limit: 60 }),
    getActiveAdvertisements(),
    getActiveAnnouncements(),
    getStoreSettings(),
    getCurrentCustomer(),
  ]);

  const storeName = settings?.store_name ?? "Manoj Confectionery Store";
  const topDiscount = [...discounted]
    .sort((a, b) => Number(b.discount_percent) - Number(a.discount_percent))
    .slice(0, 8);
  const hero = ads.find((a) => a.position === "hero") ?? null;

  return (
    <>
      <Header
        storeName={storeName}
        categories={categories}
        user={user}
        announcements={announcements.map((a) => ({ id: a.id, message: `${a.title} — ${a.message}` }))}
      />

      <main>
        {/* HERO */}
        <section className="relative overflow-hidden bg-gradient-to-br from-cocoa-900 via-cocoa-800 to-cocoa-700 text-cream">
          <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-gold-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 left-1/3 h-96 w-96 rounded-full bg-berry/20 blur-3xl" />
          <div className="container-x relative grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:py-28">
            <div className="animate-slide-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-gold-400/40 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-gold-400">
                <Sparkles className="h-3.5 w-3.5" /> Order online · Pick up in store
              </span>
              <h1 className="mt-5 font-display text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
                {hero?.title ?? (
                  <>
                    Sweet moments, <span className="text-gold-400">ready when you are.</span>
                  </>
                )}
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-cocoa-200 sm:text-lg">
                {hero?.description ??
                  "Chocolates, biscuits, namkeen, cold drinks and everyday essentials from our shop — pay securely online and collect at the counter."}
              </p>
              {hero?.discount_text && (
                <p className="mt-4 inline-block rounded-lg bg-berry px-3 py-1.5 text-sm font-bold">{hero.discount_text}</p>
              )}
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={hero?.link_url ?? "/products"} className="btn-gold">
                  Shop now <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/products?sort=popular" className="btn-secondary border-white/20 bg-white/5 text-cream hover:bg-white/10">
                  Best sellers
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {(featured.slice(0, 4).length ? featured.slice(0, 4) : newArrivals.slice(0, 4)).map((p, i) => (
                <Link
                  key={p.id}
                  href={`/products/${p.slug}`}
                  className="group animate-slide-up overflow-hidden rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 backdrop-blur transition hover:-translate-y-1 hover:bg-white/10"
                  style={{ animationDelay: `${i * 90}ms` }}
                >
                  <div className="aspect-square rounded-xl bg-cocoa-700/60" />
                  <p className="mt-3 line-clamp-1 text-sm font-semibold">{p.name}</p>
                  <p className="text-sm text-gold-400">₹{Number(p.selling_price).toFixed(0)}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* TRUST STRIP */}
        <section className="border-b border-cocoa-100 bg-white">
          <div className="container-x grid grid-cols-1 gap-4 py-6 sm:grid-cols-3">
            {[
              { icon: ShieldCheck, title: "Secure payments", text: "UPI, cards & net banking via Razorpay" },
              { icon: Store, title: "Store pickup", text: "Collect your order at our counter" },
              { icon: Truck, title: "Live stock", text: "What you see is what's on our shelf" },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cocoa-50 text-cocoa-700">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-cocoa-900">{title}</p>
                  <p className="text-xs text-cocoa-500">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CATEGORIES */}
        {categories.length > 0 && (
          <section className="container-x py-14">
            <div className="mb-8 flex items-end justify-between">
              <h2 className="section-title">Shop by category</h2>
              <Link href="/products" className="text-sm font-semibold text-cocoa-700 hover:underline">View all</Link>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-6">
              {categories.map((c) => (
                <Link
                  key={c.id}
                  href={`/category/${c.slug}`}
                  className="group flex flex-col items-center gap-2 rounded-2xl border border-cocoa-100 bg-white p-4 text-center transition hover:-translate-y-0.5 hover:border-gold-400 hover:shadow-soft"
                >
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-cocoa-50 to-gold-400/20 font-display text-xl font-bold text-cocoa-700 transition group-hover:scale-110">
                    {c.name.slice(0, 1)}
                  </span>
                  <span className="text-xs font-semibold text-cocoa-800 sm:text-sm">{c.name}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ANNOUNCEMENTS */}
        {announcements.length > 0 && (
          <section className="container-x">
            <div className="grid gap-3 md:grid-cols-2">
              {announcements.slice(0, 2).map((a) => (
                <div key={a.id} className="flex gap-3 rounded-2xl border border-gold-400/40 bg-gold-400/10 p-5">
                  <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" />
                  <div>
                    <p className="font-semibold text-cocoa-900">{a.title}</p>
                    <p className="mt-1 text-sm text-cocoa-700">{a.message}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <ProductRow title="Featured products" href="/products?featured=1" products={featured} />
        <ProductRow title="Best sellers" href="/products?sort=popular" products={bestSellers} />
        <ProductRow title="New arrivals" href="/products?sort=newest" products={newArrivals} />
        <ProductRow title="Hot deals" href="/offers" products={topDiscount} />

        {/* CONTACT CTA */}
        <section className="container-x py-14">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-cocoa-800 p-8 text-cream sm:flex-row sm:items-center sm:p-12">
            <div>
              <h2 className="font-display text-2xl font-bold sm:text-3xl">Visit us or get in touch</h2>
              <p className="mt-2 text-sm text-cocoa-200">
                {settings?.address || "Find us at the store"}
                {settings?.mobile ? ` · ${settings.mobile}` : ""}
              </p>
            </div>
            <Link href="/support" className="btn-gold">Contact us</Link>
          </div>
        </section>
      </main>

      <Footer settings={settings} />
    </>
  );
}

function ProductRow({ title, href, products }: { title: string; href: string; products: Parameters<typeof ProductCard>[0]["product"][] }) {
  if (!products.length) return null;
  return (
    <section className="container-x py-12">
      <div className="mb-6 flex items-end justify-between">
        <h2 className="section-title">{title}</h2>
        <Link href={href} className="text-sm font-semibold text-cocoa-700 hover:underline">See all</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
