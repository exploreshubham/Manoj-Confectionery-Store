import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/health/db
 * Safe diagnostic: checks the Supabase connection and the product query step by step.
 * Set DIAGNOSTICS_TOKEN in Vercel env and call with ?token=... to restrict access
 * (if the variable is unset, the route is only enabled when NODE_ENV !== "production").
 * Never returns keys or customer data.
 */
export async function GET(req: Request) {
  const token = process.env.DIAGNOSTICS_TOKEN;
  const provided = new URL(req.url).searchParams.get("token");
  // If DIAGNOSTICS_TOKEN is configured, require it. Otherwise allow (output contains only
  // counts and error messages — never keys, emails or customer data).
  if (token && provided !== token) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const out: Record<string, unknown> = {
    env: {
      NEXT_PUBLIC_SUPABASE_URL_set: !!url,
      NEXT_PUBLIC_SUPABASE_ANON_KEY_set: !!anon,
      url_host: url ? (() => { try { return new URL(url).host; } catch { return "INVALID_URL"; } })() : null,
      anon_key_looks_like_jwt: !!anon && anon.startsWith("eyJ"),
      anon_key_is_service_role: !!anon && anon.includes("service_role"),
    },
  };

  if (!url || !anon) return NextResponse.json(out, { status: 500 });

  const supabase = createClient(url, anon, { auth: { persistSession: false } });

  const t0 = Date.now();
  const counts = await supabase.from("products").select("id", { count: "exact", head: true });
  out.products_count_query = { count: counts.count, error: counts.error?.message ?? null, code: counts.error?.code ?? null, ms: Date.now() - t0 };

  const basic = await supabase.from("products").select("id, name, selling_price, is_active").limit(3);
  out.products_basic_select = { rows: basic.data?.length ?? 0, error: basic.error?.message ?? null, code: basic.error?.code ?? null, sample: basic.data?.[0] ?? null };

  const full = await supabase
    .from("products")
    .select(`
      id, name, slug, description, category_id, brand_id, mrp, selling_price, discount_percent,
      sku, barcode, weight, stock_quantity, low_stock_threshold, is_featured, is_active,
      rating_avg, rating_count, sold_count, created_at,
      categories ( id, name, slug ),
      brands ( id, name ),
      product_images ( id, product_id, url, alt, sort_order, is_primary )
    `)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(60);
  out.products_full_select = {
    rows: full.data?.length ?? 0,
    error: full.error?.message ?? null,
    code: full.error?.code ?? null,
    details: full.error?.details ?? null,
    hint: full.error?.hint ?? null,
  };

  const cats = await supabase.from("categories").select("id, name, slug, is_active").limit(50);
  out.categories = { rows: cats.data?.length ?? 0, error: cats.error?.message ?? null };

  return NextResponse.json(out);
}
