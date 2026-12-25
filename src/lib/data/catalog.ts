import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Advertisement, Announcement, Category, Product, StoreSettings } from "@/types";

const PRODUCT_SELECT = `
  id, name, slug, description, category_id, brand_id, mrp, selling_price, discount_percent,
  sku, barcode, weight, stock_quantity, low_stock_threshold, is_featured, is_active,
  rating_avg, rating_count, sold_count, created_at,
  categories ( id, name, slug ),
  brands ( id, name ),
  product_images ( id, product_id, url, alt, sort_order, is_primary )
`;

/** Public reads use the anon client; RLS already limits to active rows. */
export async function getCategories(): Promise<Category[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (error) console.error("[catalog] getCategories failed:", error.code, error.message);
  return (data ?? []) as Category[];
}

export async function getProducts(opts: {
  category?: string;
  search?: string;
  sort?: "price_asc" | "price_desc" | "newest" | "popular";
  featured?: boolean;
  limit?: number;
} = {}): Promise<Product[]> {
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("products").select(PRODUCT_SELECT).eq("is_active", true);

  if (opts.category) {
    const { data: cat } = await supabase.from("categories").select("id").eq("slug", opts.category).maybeSingle();
    if (!cat) return [];
    q = q.eq("category_id", cat.id);
  }
  if (opts.search) {
    // Strip characters that have meaning in PostgREST filter syntax.
    const term = opts.search.replace(/[%_,()*]/g, " ").trim().slice(0, 80);
    if (term) q = q.or(`name.ilike.%${term}%,description.ilike.%${term}%,sku.ilike.%${term}%`);
  }
  if (opts.featured) q = q.eq("is_featured", true);

  switch (opts.sort) {
    case "price_asc": q = q.order("selling_price", { ascending: true }); break;
    case "price_desc": q = q.order("selling_price", { ascending: false }); break;
    case "popular": q = q.order("sold_count", { ascending: false }); break;
    default: q = q.order("created_at", { ascending: false });
  }

  const { data, error } = await q.limit(opts.limit ?? 60);
  if (error) console.error("[catalog] getProducts failed:", error.code, error.message, error.details ?? "", error.hint ?? "");
  return (data ?? []) as unknown as Product[];
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("products").select(PRODUCT_SELECT).eq("slug", slug).eq("is_active", true).maybeSingle();
  return (data as unknown as Product) ?? null;
}

export async function getActiveAdvertisements(): Promise<Advertisement[]> {
  const supabase = await createSupabaseServerClient();
  const now = new Date().toISOString();
  const { data } = await supabase
    .from("advertisements")
    .select("*")
    .eq("is_active", true)
    .or(`starts_at.is.null,starts_at.lte.${now}`)
    .or(`ends_at.is.null,ends_at.gte.${now}`)
    .order("sort_order", { ascending: true });
  return (data ?? []) as Advertisement[];
}

export async function getActiveAnnouncements(): Promise<Announcement[]> {
  const supabase = await createSupabaseServerClient();
  const now = new Date().toISOString();
  const { data } = await supabase
    .from("announcements")
    .select("*")
    .eq("is_active", true)
    .or(`starts_at.is.null,starts_at.lte.${now}`)
    .or(`ends_at.is.null,ends_at.gte.${now}`)
    .order("created_at", { ascending: false })
    .limit(10);
  return (data ?? []) as Announcement[];
}

export async function getStoreSettings(): Promise<StoreSettings | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("store_settings").select("*").eq("id", 1).maybeSingle();
  return (data as StoreSettings) ?? null;
}
