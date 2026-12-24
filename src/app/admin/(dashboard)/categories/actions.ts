"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth/admin";
import { slugify } from "@/lib/utils";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional(),
  sort_order: z.coerce.number().int().default(0),
});

export type CatState = { error?: string; success?: string } | undefined;

export async function createCategoryAction(_prev: CatState, formData: FormData): Promise<CatState> {
  await requireAdmin();
  const parsed = schema.safeParse({ name: formData.get("name"), description: formData.get("description") || undefined, sort_order: formData.get("sort_order") || 0 });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const admin = createAdminClient();
  const { error } = await admin.from("categories").insert({
    name: parsed.data.name,
    slug: slugify(parsed.data.name),
    description: parsed.data.description || null,
    sort_order: parsed.data.sort_order,
  });
  if (error) return { error: error.code === "23505" ? "Category already exists" : "Could not create category" };
  revalidatePath("/admin/categories");
  revalidatePath("/");
  return { success: "Category added" };
}

export async function updateCategoryAction(id: string, data: { name: string; description: string; sort_order: number; is_active: boolean }) {
  await requireAdmin();
  const admin = createAdminClient();
  await admin.from("categories").update({ name: data.name.trim(), description: data.description || null, sort_order: data.sort_order, is_active: data.is_active }).eq("id", id);
  revalidatePath("/admin/categories");
  revalidatePath("/");
}

export async function deleteCategoryAction(id: string) {
  await requireAdmin();
  const admin = createAdminClient();
  // Products keep existing with category_id set to null (FK ON DELETE SET NULL).
  await admin.from("categories").delete().eq("id", id);
  revalidatePath("/admin/categories");
  revalidatePath("/");
}
