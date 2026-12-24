"use client";

import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { saveAdvertisementAction, deleteAdvertisementAction, toggleAdvertisementAction } from "@/app/admin/(dashboard)/advertisements/actions";
import { AD_POSITIONS } from "@/lib/constants";
import type { Advertisement } from "@/types";

function toLocal(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdvertisementManager({ ads }: { ads: Advertisement[] }) {
  const [state, action, pending] = useActionState(saveAdvertisementAction, undefined);
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <form action={action} className="admin-card h-fit space-y-4 lg:col-span-2">
        <h2 className="font-semibold text-cocoa-900">New advertisement</h2>
        <Field id="title" label="Title *" required />
        <Field id="discount_text" label="Discount text (e.g. 20% OFF)" />
        <div><label className="label" htmlFor="description">Description</label><textarea id="description" name="description" rows={2} className="input" /></div>
        <Field id="image_url" label="Banner image URL" placeholder="Upload via Storage and paste URL" />
        <Field id="link_url" label="Banner link" placeholder="/products?sort=popular" />
        <div>
          <label className="label" htmlFor="position">Display position</label>
          <select id="position" name="position" className="input">
            {AD_POSITIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="starts_at">Start</label><input id="starts_at" name="starts_at" type="datetime-local" className="input" /></div>
          <div><label className="label" htmlFor="ends_at">End</label><input id="ends_at" name="ends_at" type="datetime-local" className="input" /></div>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked className="h-4 w-4 accent-cocoa-800" /> Active</label>
        {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        {state?.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
        <button disabled={pending} className="btn-primary w-full">{pending ? "Saving..." : "Create advertisement"}</button>
      </form>

      <div className="space-y-3 lg:col-span-3">
        {ads.length === 0 && <div className="admin-card text-center text-sm text-cocoa-500">No advertisements yet.</div>}
        {ads.map((a) => <AdRow key={a.id} ad={a} />)}
      </div>
    </div>
  );
}

function Field({ id, label, required, placeholder }: { id: string; label: string; required?: boolean; placeholder?: string }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} name={id} required={required} placeholder={placeholder} className="input" />
    </div>
  );
}

function AdRow({ ad }: { ad: Advertisement }) {
  const [pending, start] = useTransition();
  return (
    <div className="admin-card flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="font-semibold text-cocoa-900">{ad.title}</p>
          <span className={`badge ${ad.is_active ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-700"}`}>{ad.is_active ? "Active" : "Inactive"}</span>
        </div>
        <p className="text-xs text-cocoa-500">{AD_POSITIONS.find((p) => p.value === ad.position)?.label} {ad.discount_text ? `· ${ad.discount_text}` : ""}</p>
        <p className="text-[11px] text-cocoa-400">{toLocal(ad.starts_at).replace("T", " ") || "Immediately"} → {toLocal(ad.ends_at).replace("T", " ") || "No end"}</p>
      </div>
      <div className="flex gap-2">
        <button disabled={pending} onClick={() => start(async () => { await toggleAdvertisementAction(ad.id, !ad.is_active); toast.success(ad.is_active ? "Deactivated" : "Activated"); })} className="btn-secondary btn-sm">
          {ad.is_active ? "Deactivate" : "Activate"}
        </button>
        <button disabled={pending} onClick={() => { if (confirm("Delete this advertisement?")) start(async () => { await deleteAdvertisementAction(ad.id); toast.success("Deleted"); }); }} className="btn-danger btn-sm">Delete</button>
      </div>
    </div>
  );
}
