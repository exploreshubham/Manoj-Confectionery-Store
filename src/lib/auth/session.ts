import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Customer } from "@/types";

/** Returns the signed-in customer's profile, or null. Safe for server components. */
export async function getCurrentCustomer(): Promise<{ email: string | null; name: string | null } | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("customers").select("full_name").eq("id", user.id).maybeSingle();
  return { email: user.email ?? null, name: (data as Pick<Customer, "full_name"> | null)?.full_name ?? null };
}
