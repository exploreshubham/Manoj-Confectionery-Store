"use client";

import { useActionState, useState, useTransition } from "react";
import { toast } from "sonner";
import { createCategoryAction, deleteCategoryAction, updateCategoryAction } from "@/app/admin/(dashboard)/categories/actions";

interface Cat { id: string; name: string; description: string | null; sort_order: number; is_active: boolean; products: { count: number }[] }

export function CategoryManager({ categories }: { categories: Cat[] }) {
  const [state, action, pending] = useActionState(createCategoryAction, undefined);
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <form action={action} className="admin-card h-fit space-y-4">
        <h2 className="font-semibold text-cocoa-900">Add category</h2>
        <div>
          <label className="label" htmlFor="cat-name">Name *</label>
          <input id="cat-name" name="name" required className="input" placeholder="e.g. Dry Fruits" />
        </div>
        <div>
          <label className="label" htmlFor="cat-desc">Description</label>
          <textarea id="cat-desc" name="description" rows={2} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="cat-sort">Sort order</label>
          <input id="cat-sort" name="sort_order" type="number" defaultValue={0} className="input" />
        </div>
        {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        {state?.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
        <button disabled={pending} className="btn-primary w-full">{pending ? "Adding..." : "Add category"}</button>
      </form>

      <div className="space-y-3 lg:col-span-2">
        {categories.map((c) => <CategoryRow key={c.id} cat={c} />)}
        {categories.length === 0 && <div className="admin-card text-center text-sm text-cocoa-500">No categories yet.</div>}
      </div>
    </div>
  );
}

function CategoryRow({ cat }: { cat: Cat }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(cat.name);
  const [description, setDescription] = useState(cat.description ?? "");
  const [sort, setSort] = useState(String(cat.sort_order));
  const [active, setActive] = useState(cat.is_active);
  const [pending, start] = useTransition();

  if (!editing) {
    return (
      <div className="admin-card flex items-center justify-between gap-4">
        <div>
          <p className="font-semibold text-cocoa-900">{cat.name} <span className={`badge ml-1 ${cat.is_active ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-700"}`}>{cat.is_active ? "Active" : "Hidden"}</span></p>
          <p className="text-xs text-cocoa-500">{cat.description || "No description"} · {cat.products?.[0]?.count ?? 0} products · order {cat.sort_order}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button onClick={() => setEditing(true)} className="btn-secondary btn-sm">Edit</button>
          <button
            disabled={pending}
            // onClick={() => {
            //   if (
            //     confirm(
            //       `Delete category "${cat.name}"? Products in it will remain but become uncategorised.`
            //     )
            //   ) {
            //     start(() => deleteCategoryAction(cat.id).then(() =>
            //        toast.success("Category deleted"))) with start(async () => { await deleteCategoryAction(cat.id); toast.success("Category deleted"); }).);
            //   }
            // }}
            onClick={() => {
  if (
    confirm(
      `Delete category "${cat.name}"? Products in it will remain but become uncategorised.`
    )
  ) {
    //shubam majnu
    start(async () => {
      await deleteCategoryAction(cat.id);
      toast.success("Category deleted");
    });
  }
}}
            className="btn-danger btn-sm"
          >
            Delete
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-card space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label">Name</label><input value={name} onChange={(e) => setName(e.target.value)} className="input" /></div>
        <div><label className="label">Sort order</label><input type="number" value={sort} onChange={(e) => setSort(e.target.value)} className="input" /></div>
        <div className="sm:col-span-2"><label className="label">Description</label><input value={description} onChange={(e) => setDescription(e.target.value)} className="input" /></div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-cocoa-800" /> Active</label>
      <div className="flex gap-2">
        <button
          disabled={pending}
          onClick={() => start(async () => { await updateCategoryAction(cat.id, { name, description, sort_order: Number(sort) || 0, is_active: active }); toast.success("Category updated"); setEditing(false); })}
          className="btn-primary btn-sm"
        >
          Save
        </button>
        <button onClick={() => setEditing(false)} className="btn-secondary btn-sm">Cancel</button>
      </div>
    </div>
  );
}
