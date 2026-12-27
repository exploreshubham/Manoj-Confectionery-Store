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

function logError(label: string, err: { code?: string; message?: string; details?: string; hint?: string } | null) {
  if (!err) return;
  console.error(`[catalog] ${label} failed:`, err.code ?? "", err.message ?? "", err.details ?? "", err.hint ?? "");
}

/** Public reads use the anon client; RLS already limits to active rows. */
export async function getCategories(): Promise<Category[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (error) {
    logError("getCategories", error);
    // Fallback: some schemas may not have is_active/sort_order.
    const retry = await supabase.from("categories").select("*");
    if (retry.error) logError("getCategories fallback", retry.error);
    return ((retry.data ?? []) as Category[]).filter((c) => c.is_active !== false);
  }
  return (data ?? []) as Category[];
}

type ProductRow = Record<string, unknown> & {
  id: string;
  category_id?: string | null;
  brand_id?: string | null;
};

/** Normalises a raw product row into the Product shape used by the UI. */
function normaliseProduct(row: ProductRow): Product {
  const p = { ...row } as unknown as Product;
  p.mrp = Number(p.mrp ?? 0);
  p.selling_price = Number(p.selling_price ?? 0);
  p.stock_quantity = Number(p.stock_quantity ?? 0);
  p.low_stock_threshold = Number(p.low_stock_threshold ?? 5);
  p.discount_percent =
    p.discount_percent != null
      ? Number(p.discount_percent)
      : p.mrp > 0
        ? Math.round(((p.mrp - p.selling_price) / p.mrp) * 100)
        : 0;
  p.rating_avg = Number(p.rating_avg ?? 0);
  p.rating_count = Number(p.rating_count ?? 0);
  p.sold_count = Number(p.sold_count ?? 0);
  p.is_featured = !!p.is_featured;
  p.is_active = p.is_active !== false;
  p.product_images = Array.isArray(p.product_images) ? p.product_images : [];
  return p;
}

/**
 * Fetches active products.
 * Primary path: one query with embedded categories/brands/product_images.
 * Fallback: if the embedded select fails (e.g. a foreign-key relationship is missing in the
 * database), fetch products with a plain select and attach categories/brands/images separately,
 * so the storefront still shows products instead of an empty list.
 */
export async function getProducts(opts: {
  category?: string;
  search?: string;
  sort?: "price_asc" | "price_desc" | "newest" | "popular";
  featured?: boolean;
  limit?: number;
} = {}): Promise<Product[]> {
  const supabase = await createSupabaseServerClient();

  let categoryId: string | null = null;
  if (opts.category) {
    const { data: cat, error: catErr } = await supabase
      .from("categories")
      .select("id")
      .eq("slug", opts.category)
      .maybeSingle();
    if (catErr) logError("getProducts category lookup", catErr);
    if (!cat) return [];
    categoryId = cat.id;
  }

  const applyFilters = <T extends { eq: Function; or: Function; order: Function; limit: Function }>(q: T): T => {
    let out = q.eq("is_active", true);
    if (categoryId) out = out.eq("category_id", categoryId);
    if (opts.search) {
      // Strip characters that have meaning in PostgREST filter syntax.
      const term = opts.search.replace(/[%_,()*]/g, " ").trim().slice(0, 80);
      if (term) out = out.or(`name.ilike.%${term}%,description.ilike.%${term}%,sku.ilike.%${term}%`);
    }
    if (opts.featured) out = out.eq("is_featured", true);
    switch (opts.sort) {
      case "price_asc": out = out.order("selling_price", { ascending: true }); break;
      case "price_desc": out = out.order("selling_price", { ascending: false }); break;
      case "popular": out = out.order("sold_count", { ascending: false }); break;
      default: out = out.order("created_at", { ascending: false });
    }
    return out.limit(opts.limit ?? 60);
  };

  // --- Primary path: embedded select ---
  const primary = await applyFilters(supabase.from("products").select(PRODUCT_SELECT));
  if (!primary.error) {
    return ((primary.data ?? []) as unknown as ProductRow[]).map(normaliseProduct);
  }
  logError("getProducts embedded select", primary.error);

  // --- Fallback path: plain select + separate relationship lookups ---
  const plain = await applyFilters(supabase.from("products").select("*"));
  if (plain.error) {
    logError("getProducts plain select", plain.error);
    return [];
  }
  const rows = (plain.data ?? []) as ProductRow[];
  if (rows.length === 0) return [];

  const productIds = rows.map((r) => r.id);
  const categoryIds = [...new Set(rows.map((r) => r.category_id).filter(Boolean))] as string[];
  const brandIds = [...new Set(rows.map((r) => r.brand_id).filter(Boolean))] as string[];

  const [catsRes, brandsRes, imagesRes] = await Promise.all([
    categoryIds.length
      ? supabase.from("categories").select("id, name, slug").in("id", categoryIds)
      : Promise.resolve({ data: [], error: null }),
    brandIds.length
      ? supabase.from("brands").select("id, name").in("id", brandIds)
      : Promise.resolve({ data: [], error: null }),
    supabase.from("product_images").select("id, product_id, url, alt, sort_order, is_primary").in("product_id", productIds),
  ]);
  if (catsRes.error) logError("getProducts categories lookup", catsRes.error);
  if (brandsRes.error) logError("getProducts brands lookup", brandsRes.error);
  if (imagesRes.error) logError("getProducts images lookup", imagesRes.error);

  const catMap = new Map((catsRes.data ?? []).map((c: { id: string; name: string; slug: string }) => [c.id, c]));
  const brandMap = new Map((brandsRes.data ?? []).map((b: { id: string; name: string }) => [b.id, b]));
  const imgMap = new Map<string, { id: string; product_id: string; url: string; alt: string | null; sort_order: number; is_primary: boolean }[]>();
  for (const img of (imagesRes.data ?? []) as { id: string; product_id: string; url: string; alt: string | null; sort_order: number; is_primary: boolean }[]) {
    const list = imgMap.get(img.product_id) ?? [];
    list.push(img);
    imgMap.set(img.product_id, list);
  }

  return rows.map((r) =>
    normaliseProduct({
      ...r,
      categories: r.category_id ? catMap.get(r.category_id as string) ?? null : null,
      brands: r.brand_id ? brandMap.get(r.brand_id as string) ?? null : null,
      product_images: imgMap.get(r.id) ?? [],
    }),
  );
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (!error) return data ? normaliseProduct(data as unknown as ProductRow) : null;
  logError("getProductBySlug embedded select", error);

  // Fallback without embeds.
  const plain = await supabase.from("products").select("*").eq("slug", slug).eq("is_active", true).maybeSingle();
  if (plain.error) {
    logError("getProductBySlug plain select", plain.error);
    return null;
  }
  if (!plain.data) return null;
  const row = plain.data as ProductRow;

  const [catRes, brandRes, imgRes] = await Promise.all([
    row.category_id ? supabase.from("categories").select("id, name, slug").eq("id", row.category_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    row.brand_id ? supabase.from("brands").select("id, name").eq("id", row.brand_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    supabase.from("product_images").select("id, product_id, url, alt, sort_order, is_primary").eq("product_id", row.id),
  ]);

  return normaliseProduct({
    ...row,
    categories: catRes.data ?? null,
    brands: brandRes.data ?? null,
    product_images: imgRes.data ?? [],
  });
}

export async function getActiveAdvertisements(): Promise<Advertisement[]> {
  const supabase = await createSupabaseServerClient();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("advertisements")
    .select("*")
    .eq("is_active", true)
    .or(`starts_at.is.null,starts_at.lte.${now}`)
    .or(`ends_at.is.null,ends_at.gte.${now}`)
    .order("sort_order", { ascending: true });
  if (error) {
    logError("getActiveAdvertisements", error);
    return [];
  }
  return (data ?? []) as Advertisement[];
}

export async function getActiveAnnouncements(): Promise<Announcement[]> {
  const supabase = await createSupabaseServerClient();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("announcements")
    .select("*")
    .eq("is_active", true)
    .or(`starts_at.is.null,starts_at.lte.${now}`)
    .or(`ends_at.is.null,ends_at.gte.${now}`)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) {
    logError("getActiveAnnouncements", error);
    return [];
  }
  return (data ?? []) as Announcement[];
}

export async function getStoreSettings(): Promise<StoreSettings | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("store_settings").select("*").eq("id", 1).maybeSingle();
  if (error) {
    logError("getStoreSettings", error);
    return null;
  }
  return (data as StoreSettings) ?? null;
}
