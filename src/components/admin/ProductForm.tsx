"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Trash2, Star, X } from "lucide-react";
import { toast } from "sonner";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ProductActionState } from "@/app/admin/(dashboard)/products/actions";

export interface ProductFormValues {
  id?: string;
  name: string;
  description: string;
  category_id: string;
  brand_id: string;
  mrp: string;
  selling_price: string;
  sku: string;
  barcode: string;
  weight: string;
  stock_quantity: string;
  low_stock_threshold: string;
  is_featured: boolean;
  is_active: boolean;
}

interface Props {
  mode: "create" | "edit";
  initial: ProductFormValues;
  categories: { id: string; name: string }[];
  brands: { id: string; name: string }[];
  existingImages?: { id: string; url: string; is_primary: boolean }[];
  action: (prev: ProductActionState, formData: FormData) => Promise<ProductActionState>;
  onDeleteImage?: (imageId: string) => Promise<void>;
  onSetPrimary?: (imageId: string) => Promise<void>;
}

export function ProductForm({ mode, initial, categories, brands, existingImages = [], action, onDeleteImage, onSetPrimary }: Props) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(action, undefined);
  const [urls, setUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [price, setPrice] = useState({ mrp: initial.mrp, selling_price: initial.selling_price });
  const [newBrand, setNewBrand] = useState("");
  const [brandList, setBrandList] = useState(brands);
  const [brandId, setBrandId] = useState(initial.brand_id);

  const discount = Number(price.mrp) > 0 && Number(price.mrp) >= Number(price.selling_price)
    ? Math.round(((Number(price.mrp) - Number(price.selling_price)) / Number(price.mrp)) * 100)
    : 0;

  async function uploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    const supabase = createSupabaseBrowserClient();
    const uploaded: string[] = [];
    for (const file of Array.from(files).slice(0, 6)) {
      if (!file.type.startsWith("image/")) continue;
      if (file.size > 4 * 1024 * 1024) {
        toast.error(`${file.name} is larger than 4 MB`);
        continue;
      }
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("product-images").upload(path, file, { contentType: file.type });
      if (error) {
        toast.error(`Upload failed: ${file.name}`);
        continue;
      }
      uploaded.push(supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl);
    }
    setUrls((u) => [...u, ...uploaded]);
    setUploading(false);
  }

  async function addBrand() {
    const name = newBrand.trim();
    if (!name) return;
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase.from("brands").insert({ name }).select("id, name").single();
    if (error) {
      toast.error("Could not add brand (it may already exist)");
      return;
    }
    setBrandList((b) => [...b, data]);
    setBrandId(data.id);
    setNewBrand("");
  }

  return (
    <form action={formAction} className="space-y-6">
      {urls.map((u) => <input key={u} type="hidden" name="image_urls" value={u} />)}

      <div className="admin-card space-y-4">
        <h2 className="font-semibold text-cocoa-900">Product details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="name">Product name *</label>
            <input id="name" name="name" required defaultValue={initial.name} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="category_id">Category</label>
            <select id="category_id" name="category_id" defaultValue={initial.category_id} className="input">
              <option value="">— Select —</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="brand_id">Brand</label>
            <select id="brand_id" name="brand_id" value={brandId} onChange={(e) => setBrandId(e.target.value)} className="input">
              <option value="">— No brand —</option>
              {brandList.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <div className="mt-2 flex gap-2">
              <input value={newBrand} onChange={(e) => setNewBrand(e.target.value)} placeholder="Add new brand" className="input py-1.5 text-xs" />
              <button type="button" onClick={addBrand} className="btn-secondary btn-sm">Add</button>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="description">Description</label>
            <textarea id="description" name="description" rows={4} defaultValue={initial.description} className="input" />
          </div>
        </div>
      </div>

      <div className="admin-card space-y-4">
        <h2 className="font-semibold text-cocoa-900">Pricing &amp; inventory</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label" htmlFor="mrp">MRP (₹) *</label>
            <input id="mrp" name="mrp" type="number" step="0.01" min="0" required value={price.mrp} onChange={(e) => setPrice((p) => ({ ...p, mrp: e.target.value }))} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="selling_price">Selling price (₹) *</label>
            <input id="selling_price" name="selling_price" type="number" step="0.01" min="0" required value={price.selling_price} onChange={(e) => setPrice((p) => ({ ...p, selling_price: e.target.value }))} className="input" />
          </div>
          <div>
            <label className="label">Discount</label>
            <div className="input flex items-center bg-cocoa-50 text-cocoa-600">{discount}%</div>
          </div>
          <div>
            <label className="label" htmlFor="weight">Weight / quantity</label>
            <input id="weight" name="weight" defaultValue={initial.weight} placeholder="e.g. 200 g" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="sku">SKU</label>
            <input id="sku" name="sku" defaultValue={initial.sku} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="barcode">Barcode</label>
            <input id="barcode" name="barcode" defaultValue={initial.barcode} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="stock_quantity">Stock quantity *</label>
            <input id="stock_quantity" name="stock_quantity" type="number" min="0" required defaultValue={initial.stock_quantity} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="low_stock_threshold">Low stock alert at</label>
            <input id="low_stock_threshold" name="low_stock_threshold" type="number" min="0" defaultValue={initial.low_stock_threshold} className="input" />
          </div>
        </div>
        <div className="flex flex-wrap gap-6 pt-1 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="is_active" defaultChecked={initial.is_active} className="h-4 w-4 accent-cocoa-800" /> Visible on store</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="is_featured" defaultChecked={initial.is_featured} className="h-4 w-4 accent-cocoa-800" /> Featured product</label>
        </div>
      </div>

      <div className="admin-card space-y-4">
        <h2 className="font-semibold text-cocoa-900">Product images</h2>

        {existingImages.length > 0 && (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {existingImages.map((img) => (
              <div key={img.id} className="group relative aspect-square overflow-hidden rounded-xl border border-cocoa-100">
                <img src={img.url} alt="" className="h-full w-full object-cover" />
                {img.is_primary && <span className="absolute left-1.5 top-1.5 rounded bg-gold-500 px-1.5 py-0.5 text-[10px] font-bold text-cocoa-900">Primary</span>}
                <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-black/50 p-1 opacity-0 transition group-hover:opacity-100">
                  {!img.is_primary && onSetPrimary && (
                    <button type="button" onClick={() => onSetPrimary(img.id)} className="rounded bg-white/90 p-1 text-cocoa-800" title="Set primary"><Star className="h-3.5 w-3.5" /></button>
                  )}
                  {onDeleteImage && (
                    <button type="button" onClick={() => { if (confirm("Remove this image?")) onDeleteImage(img.id); }} className="rounded bg-white/90 p-1 text-red-600" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-cocoa-200 p-6 text-center transition hover:border-cocoa-400">
          <ImagePlus className="h-6 w-6 text-cocoa-400" />
          <span className="mt-2 text-sm font-medium text-cocoa-700">{uploading ? "Uploading..." : "Click to upload images (max 4 MB each)"}</span>
          <span className="text-xs text-cocoa-400">PNG, JPG or WebP · multiple allowed</span>
          <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(e) => uploadFiles(e.target.files)} disabled={uploading} />
        </label>

        {urls.length > 0 && (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {urls.map((u, i) => (
              <div key={u} className="relative aspect-square overflow-hidden rounded-xl border border-gold-400">
                <img src={u} alt="" className="h-full w-full object-cover" />
                {i === 0 && existingImages.length === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-gold-500 px-1.5 py-0.5 text-[10px] font-bold text-cocoa-900">Primary</span>}
                <button type="button" onClick={() => setUrls((arr) => arr.filter((x) => x !== u))} className="absolute right-1 top-1 rounded bg-white/90 p-0.5 text-red-600"><X className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state?.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}

      <div className="flex gap-3">
        <button type="submit" disabled={pending || uploading} className="btn-primary">{pending ? "Saving..." : mode === "create" ? "Create product" : "Save changes"}</button>
        <button type="button" onClick={() => router.push("/admin/products")} className="btn-secondary">Back to products</button>
      </div>
    </form>
  );
}
