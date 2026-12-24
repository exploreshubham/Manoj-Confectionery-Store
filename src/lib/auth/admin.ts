import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

/** Returns the logged-in admin, or redirects to /admin/login. */
export async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await supabase.from("admin_users").select("id, role, full_name").eq("id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=not_admin");
  return { user, admin };
}
