import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.replace(/[%_,()*]/g, " ").trim().slice(0, 80);
  if (!q || q.length < 2) return NextResponse.json([]);
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("products")
    .select("id, name, slug")
    .eq("is_active", true)
    .ilike("name", `%${q}%`)
    .limit(6);
  return NextResponse.json(data ?? []);
}
