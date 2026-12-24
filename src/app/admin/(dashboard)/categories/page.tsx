import { createAdminClient } from "@/lib/supabase/admin";
import { CategoryManager } from "@/components/admin/CategoryManager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Categories" };

export default async function AdminCategoriesPage() {
  const admin = createAdminClient();
  const { data } = await admin.from("categories").select("id, name, description, sort_order, is_active, products(count)").order("sort_order");
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-cocoa-900">Categories</h1>
        <p className="text-sm text-cocoa-500">Create unlimited categories. Changes go live on the storefront immediately.</p>
      </div>
      <CategoryManager categories={(data ?? []) as never} />
    </div>
  );
}
