"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth/admin";
import { slugify } from "@/lib/utils";

const productSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(150),
  slug: z.string().trim().max(160).optional(),
  description: z.string().trim().max(4000).optional(),
  category_id: z.string().uuid().nullable().optional(),
  brand_id: z.string().uuid().nullable().optional(),
  mrp: z.coerce.number().min(0, "MRP must be 0 or more"),
  selling_price: z.coerce.number().min(0, "Selling price must be 0 or more"),
  sku: z.string().trim().max(60).optional(),
  barcode: z.string().trim().max(60).optional(),
  weight: z.string().trim().max(40).optional(),
  stock_quantity: z.coerce.number().int().min(0, "Stock cannot be negative"),
  low_stock_threshold: z.coerce.number().int().min(0).default(5),
  is_featured: z.coerce.boolean().default(false),
  is_active: z.coerce.boolean().default(true),
});

export type ProductActionState = { error?: string; success?: string } | undefined;

function parseForm(formData: FormData) {
  const raw = Object.fromEntries(formData.entries());
  return productSchema.safeParse({
    ...raw,
    category_id: raw.category_id ? String(raw.category_id) : null,
    brand_id: raw.brand_id ? String(raw.brand_id) : null,
    is_featured: formData.get("is_featured") === "on",
    is_active: formData.get("is_active") === "on",
    low_stock_threshold: raw.low_stock_threshold || 5,
  });
}

export async function createProductAction(_prev: ProductActionState, formData: FormData): Promise<ProductActionState> {
  const { user } = await requireAdmin();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.selling_price > parsed.data.mrp) return { error: "Selling price cannot exceed MRP" };

  const admin = createAdminClient();
  const slug = parsed.data.slug ? slugify(parsed.data.slug) : `${slugify(parsed.data.name)}-${Date.now().toString(36)}`;

  const { data, error } = await admin
    .from("products")
    .insert({
      name: parsed.data.name,
      slug,
      description: parsed.data.description || null,
      category_id: parsed.data.category_id || null,
      brand_id: parsed.data.brand_id || null,
      mrp: parsed.data.mrp,
      selling_price: parsed.data.selling_price,
      sku: parsed.data.sku || null,
      barcode: parsed.data.barcode || null,
      weight: parsed.data.weight || null,
      stock_quantity: parsed.data.stock_quantity,
      low_stock_threshold: parsed.data.low_stock_threshold,
      is_featured: parsed.data.is_featured,
      is_active: parsed.data.is_active,
    })
    .select("id")
    .single();
  if (error || !data) {
    if (error?.code === "23505") return { error: "A product with this slug or SKU already exists" };
    console.error(error);
    return { error: "Could not create product" };
  }

  await saveImages(data.id, formData);
  if (parsed.data.stock_quantity > 0) {
    await admin.from("inventory_transactions").insert({ product_id: data.id, change_qty: parsed.data.stock_quantity, reason: "restock", note: "Initial stock", created_by: user.id });
  }

  revalidatePath("/admin/products");
  revalidatePath("/");
  redirect("/admin/products");
}

export async function updateProductAction(id: string, _prev: ProductActionState, formData: FormData): Promise<ProductActionState> {
  await requireAdmin();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.selling_price > parsed.data.mrp) return { error: "Selling price cannot exceed MRP" };

  const admin = createAdminClient();
  const { data: before } = await admin.from("products").select("stock_quantity").eq("id", id).maybeSingle();

  const { error } = await admin
    .from("products")
    .update({
      name: parsed.data.name,
      description: parsed.data.description || null,
      category_id: parsed.data.category_id || null,
      brand_id: parsed.data.brand_id || null,
      mrp: parsed.data.mrp,
      selling_price: parsed.data.selling_price,
      sku: parsed.data.sku || null,
      barcode: parsed.data.barcode || null,
      weight: parsed.data.weight || null,
      stock_quantity: parsed.data.stock_quantity,
      low_stock_threshold: parsed.data.low_stock_threshold,
      is_featured: parsed.data.is_featured,
      is_active: parsed.data.is_active,
    })
    .eq("id", id);
  if (error) {
    if (error.code === "23505") return { error: "SKU already used by another product" };
    return { error: "Could not update product" };
  }

  const diff = parsed.data.stock_quantity - Number(before?.stock_quantity ?? 0);
  if (diff !== 0) {
    await admin.from("inventory_transactions").insert({ product_id: id, change_qty: diff, reason: "adjustment", note: "Manual stock adjustment from product edit" });
  }

  await saveImages(id, formData);
  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${id}`);
  revalidatePath("/");
  return { success: "Product updated" };
}

async function saveImages(productId: string, formData: FormData) {
  const urls = formData.getAll("image_urls").map(String).filter(Boolean);
  if (urls.length === 0) return;
  const admin = createAdminClient();
  const { count } = await admin.from("product_images").select("id", { count: "exact", head: true }).eq("product_id", productId);
  const start = count ?? 0;
  await admin.from("product_images").insert(
    urls.map((url, i) => ({ product_id: productId, url, sort_order: start + i, is_primary: start === 0 && i === 0 })),
  );
}

export async function deleteProductImageAction(imageId: string, productId: string) {
  await requireAdmin();
  const admin = createAdminClient();
  await admin.from("product_images").delete().eq("id", imageId);
  revalidatePath(`/admin/products/${productId}`);
}

export async function setPrimaryImageAction(imageId: string, productId: string) {
  await requireAdmin();
  const admin = createAdminClient();
  await admin.from("product_images").update({ is_primary: false }).eq("product_id", productId);
  await admin.from("product_images").update({ is_primary: true }).eq("id", imageId);
  revalidatePath(`/admin/products/${productId}`);
}

export async function deleteProductAction(id: string) {
  await requireAdmin();
  const admin = createAdminClient();
  // Soft-delete keeps order history intact: hide from store, keep the row.
  await admin.from("products").update({ is_active: false }).eq("id", id);
  revalidatePath("/admin/products");
  revalidatePath("/");
}

export async function toggleProductActiveAction(id: string, active: boolean) {
  await requireAdmin();
  const admin = createAdminClient();
  await admin.from("products").update({ is_active: active }).eq("id", id);
  revalidatePath("/admin/products");
  revalidatePath("/");
}
