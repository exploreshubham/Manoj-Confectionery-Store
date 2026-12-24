import { notFound } from "next/navigation";
import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { ProductForm, type ProductFormValues } from "@/components/admin/ProductForm";
import { updateProductAction, deleteProductImageAction, setPrimaryImageAction, createProductAction } from "@/app/admin/(dashboard)/products/actions";

export const dynamic = "force-dynamic";

async function loadOptions() {
  const admin = createAdminClient();
  const [{ data: categories }, { data: brands }] = await Promise.all([
    admin.from("categories").select("id, name").order("sort_order"),
    admin.from("brands").select("id, name").order("name"),
  ]);
  return { categories: categories ?? [], brands: brands ?? [] };
}

export async function AdminProductFormPage({ id }: { id?: string }) {
  const { categories, brands } = await loadOptions();
  const admin = createAdminClient();

  if (!id) {
    const empty: ProductFormValues = {
      name: "", description: "", category_id: "", brand_id: "", mrp: "", selling_price: "", sku: "", barcode: "",
      weight: "", stock_quantity: "0", low_stock_threshold: "5", is_featured: false, is_active: true,
    };
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <Header title="Add product" />
        <ProductForm mode="create" initial={empty} categories={categories} brands={brands} action={createProductAction} />
      </div>
    );
  }

  const { data: p } = await admin
    .from("products")
    .select("*, product_images(id, url, is_primary, sort_order)")
    .eq("id", id)
    .maybeSingle();
  if (!p) notFound();

  const initial: ProductFormValues = {
    id: p.id,
    name: p.name,
    description: p.description ?? "",
    category_id: p.category_id ?? "",
    brand_id: p.brand_id ?? "",
    mrp: String(p.mrp),
    selling_price: String(p.selling_price),
    sku: p.sku ?? "",
    barcode: p.barcode ?? "",
    weight: p.weight ?? "",
    stock_quantity: String(p.stock_quantity),
    low_stock_threshold: String(p.low_stock_threshold),
    is_featured: p.is_featured,
    is_active: p.is_active,
  };
  const images = [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Header title={`Edit: ${p.name}`} />
      <ProductForm
        mode="edit"
        initial={initial}
        categories={categories}
        brands={brands}
        existingImages={images}
        action={updateProductAction.bind(null, p.id)}
        onDeleteImage={async (imageId: string) => {
          "use server";
          await deleteProductImageAction(imageId, p.id);
        }}
        onSetPrimary={async (imageId: string) => {
          "use server";
          await setPrimaryImageAction(imageId, p.id);
        }}
      />
    </div>
  );
}

function Header({ title }: { title: string }) {
  return (
    <div className="flex items-center justify-between">
      <h1 className="font-display text-2xl font-bold text-cocoa-900">{title}</h1>
      <Link href="/admin/products" className="text-sm font-medium text-cocoa-600 hover:underline">← All products</Link>
    </div>
  );
}
