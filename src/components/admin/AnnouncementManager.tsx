"use client";

import { useActionState, useState, useTransition } from "react";
import { toast } from "sonner";
import { createAnnouncementAction, deleteAnnouncementAction, updateAnnouncementAction } from "@/app/admin/(dashboard)/announcements/actions";
import { ANNOUNCEMENT_TYPES } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import type { Announcement } from "@/types";

export function AnnouncementManager({ items }: { items: Announcement[] }) {
  const [state, action, pending] = useActionState(createAnnouncementAction, undefined);
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <form action={action} className="admin-card h-fit space-y-4 lg:col-span-2">
        <h2 className="font-semibold text-cocoa-900">Publish announcement</h2>
        <div><label className="label" htmlFor="a-title">Title *</label><input id="a-title" name="title" required className="input" /></div>
        <div>
          <label className="label" htmlFor="a-type">Type</label>
          <select id="a-type" name="type" className="input">
            {ANNOUNCEMENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div><label className="label" htmlFor="a-msg">Message *</label><textarea id="a-msg" name="message" rows={3} required className="input" /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked className="h-4 w-4 accent-cocoa-800" /> Publish immediately</label>
        {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        {state?.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
        <button disabled={pending} className="btn-primary w-full">{pending ? "Publishing..." : "Publish"}</button>
      </form>

      <div className="space-y-3 lg:col-span-3">
        {items.length === 0 && <div className="admin-card text-center text-sm text-cocoa-500">No announcements yet.</div>}
        {items.map((a) => <Row key={a.id} item={a} />)}
      </div>
    </div>
  );
}

function Row({ item }: { item: Announcement }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [message, setMessage] = useState(item.message);
  const [type, setType] = useState(item.type);
  const [active, setActive] = useState(item.is_active);
  const [pending, start] = useTransition();

  if (!editing) {
    return (
      <div className="admin-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-cocoa-900">{item.title}</p>
            <p className="mt-0.5 text-sm text-cocoa-600">{item.message}</p>
            <p className="mt-1 text-[11px] text-cocoa-400">{ANNOUNCEMENT_TYPES.find((t) => t.value === item.type)?.label} · {formatDate(item.created_at)}</p>
          </div>
          <span className={`badge shrink-0 ${item.is_active ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-700"}`}>{item.is_active ? "Active" : "Hidden"}</span>
        </div>
        <div className="mt-3 flex gap-2">
          <button onClick={() => setEditing(true)} className="btn-secondary btn-sm">Edit</button>
          <button
            disabled={pending}
            onClick={() => start(async () => { await updateAnnouncementAction(item.id, { title: item.title, message: item.message, type: item.type, is_active: !item.is_active }); toast.success(item.is_active ? "Hidden" : "Published"); })}
            className="btn-secondary btn-sm"
          >
            {item.is_active ? "Deactivate" : "Activate"}
          </button>
          <button disabled={pending} onClick={() => { if (confirm("Delete this announcement?")) start(async () => { await deleteAnnouncementAction(item.id); toast.success("Deleted"); }); }} className="btn-danger btn-sm">Delete</button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-card space-y-3">
      <input value={title} onChange={(e) => setTitle(e.target.value)} className="input" />
      <select value={type} onChange={(e) => setType(e.target.value)} className="input">
        {ANNOUNCEMENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </select>
      <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} className="input" />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-cocoa-800" /> Active</label>
      <div className="flex gap-2">
        <button disabled={pending} onClick={() => start(async () => { await updateAnnouncementAction(item.id, { title, message, type, is_active: active }); toast.success("Updated"); setEditing(false); })} className="btn-primary btn-sm">Save</button>
        <button onClick={() => setEditing(false)} className="btn-secondary btn-sm">Cancel</button>
      </div>
    </div>
  );
}
