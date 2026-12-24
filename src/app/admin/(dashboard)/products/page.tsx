import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatINR } from "@/lib/utils";
import { ProductToggleButtons } from "@/components/admin/ProductToggleButtons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Products" };

export default async function AdminProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string }> }) {
  const { q, filter } = await searchParams;
  const admin = createAdminClient();
  let query = admin
    .from("products")
    .select("id, name, sku, mrp, selling_price, stock_quantity, low_stock_threshold, is_active, is_featured, categories(name), brands(name), product_images(url, is_primary)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (q) {
    const term = q.replace(/[%_,()*]/g, " ").trim().slice(0, 80);
    if (term) query = query.or(`name.ilike.%${term}%,sku.ilike.%${term}%,barcode.eq.${term}`);
  }
  if (filter === "low") query = query.filter("stock_quantity", "lte", "5");
  const { data } = await query;
  const products = (data ?? []) as unknown as {
    id: string; name: string; sku: string | null; mrp: number; selling_price: number; stock_quantity: number;
    low_stock_threshold: number; is_active: boolean; is_featured: boolean;
    categories: { name: string } | null; brands: { name: string } | null; product_images: { url: string; is_primary: boolean }[];
  }[];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-cocoa-900">Products</h1>
          <p className="text-sm text-cocoa-500">Active products appear on the storefront immediately.</p>
        </div>
        <Link href="/admin/products/new" className="btn-primary btn-sm">+ Add product</Link>
      </div>

      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q ?? ""} placeholder="Search name, SKU or barcode" className="input max-w-xs" />
        <select name="filter" defaultValue={filter ?? ""} className="input w-auto">
          <option value="">All products</option>
          <option value="low">Low stock</option>
        </select>
        <button className="btn-secondary btn-sm">Filter</button>
      </form>

      <div className="admin-card overflow-x-auto p-0">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-cocoa-100 bg-cocoa-50/60 text-xs uppercase tracking-wide text-cocoa-500">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cocoa-100">
            {products.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-cocoa-500">No products found.</td></tr>
            )}
            {products.map((p) => {
              const img = p.product_images?.find((i) => i.is_primary)?.url ?? p.product_images?.[0]?.url;
              const low = p.stock_quantity <= p.low_stock_threshold;
              return (
                <tr key={p.id} className="hover:bg-cocoa-50/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-cocoa-100">
                        {img && <img src={img} alt="" className="h-full w-full object-cover" />}
                      </div>
                      <div>
                        <p className="font-semibold text-cocoa-900">{p.name}</p>
                        <p className="text-xs text-cocoa-500">{p.brands?.name ?? "No brand"} · SKU {p.sku ?? "—"}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-cocoa-600">{p.categories?.name ?? "—"}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{formatINR(p.selling_price)}</p>
                    <p className="text-xs text-cocoa-400 line-through">{formatINR(p.mrp)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={low ? "font-bold text-orange-600" : "text-cocoa-700"}>{p.stock_quantity}</span>
                    {low && <span className="ml-1.5 text-[11px] text-orange-600">low</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${p.is_active ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-700"}`}>{p.is_active ? "Active" : "Hidden"}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Link href={`/admin/products/${p.id}`} className="btn-secondary btn-sm">Edit</Link>
                      <ProductToggleButtons id={p.id} active={p.is_active} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
