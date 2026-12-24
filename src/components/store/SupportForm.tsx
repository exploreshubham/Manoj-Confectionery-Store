"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { COMPLAINT_CATEGORIES } from "@/lib/constants";

interface SupportProps {
  loggedIn: boolean;
  defaults: { name: string; mobile: string };
  orderId?: string;
}

export function SupportForm({ loggedIn, defaults, orderId }: SupportProps) {
  const router = useRouter();
  const [form, setForm] = useState({
    customer_name: defaults.name,
    mobile: defaults.mobile,
    order_id: orderId ?? "",
    category: "complaint",
    subject: "",
    description: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [ticket, setTicket] = useState<{ ticket_number: string; id: string } | null>(null);

  function update(k: keyof typeof form, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!loggedIn) {
      router.push("/login?next=/support");
      return;
    }
    setBusy(true);
    try {
      let image_url: string | null = null;
      if (file) {
        const { createSupabaseBrowserClient } = await import("@/lib/supabase/client");
        const supabase = createSupabaseBrowserClient();
        const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
        const path = `${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("complaint-images").upload(path, file, { contentType: file.type });
        if (upErr) {
          toast.error("Image upload failed. Try submitting without the image.");
        } else {
          image_url = supabase.storage.from("complaint-images").getPublicUrl(path).data.publicUrl;
        }
      }

      const res = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, order_id: form.order_id || null, image_url }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not submit");
        return;
      }
      setTicket(data);
      toast.success(`Submitted — ticket ${data.ticket_number}`);
    } finally {
      setBusy(false);
    }
  }

  if (ticket) {
    return (
      <div className="card p-6 text-center">
        <p className="font-display text-xl font-bold text-cocoa-900">Thank you — we&apos;ve received your message</p>
        <p className="mt-2 text-sm text-cocoa-600">Your ticket ID is</p>
        <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-cocoa-900">{ticket.ticket_number}</p>
        <p className="mt-3 text-sm text-cocoa-500">Track its status below or on your account page.</p>
        <button className="btn-secondary mt-5" onClick={() => { setTicket(null); setForm((f) => ({ ...f, subject: "", description: "" })); setFile(null); }}>
          Submit another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="customer_name">Your name</label>
          <input id="customer_name" required value={form.customer_name} onChange={(e) => update("customer_name", e.target.value)} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="mobile">Mobile number</label>
          <input id="mobile" required inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} value={form.mobile} onChange={(e) => update("mobile", e.target.value.replace(/\D/g, ""))} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="category">Category</label>
          <select id="category" value={form.category} onChange={(e) => update("category", e.target.value)} className="input">
            {COMPLAINT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="order_id">Order ID (optional)</label>
          <input id="order_id" value={form.order_id} onChange={(e) => update("order_id", e.target.value)} className="input font-mono text-xs" placeholder="Paste your order UUID" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="subject">Subject</label>
          <input id="subject" required maxLength={150} value={form.subject} onChange={(e) => update("subject", e.target.value)} className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="description">Description</label>
          <textarea id="description" required rows={4} maxLength={2000} value={form.description} onChange={(e) => update("description", e.target.value)} className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="image">Image attachment (optional)</label>
          <input id="image" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm text-cocoa-600 file:mr-3 file:rounded-lg file:border-0 file:bg-cocoa-100 file:px-3 file:py-2 file:text-sm file:font-medium" />
        </div>
      </div>
      <button disabled={busy} className="btn-primary">{busy ? "Submitting..." : loggedIn ? "Submit" : "Log in to submit"}</button>
    </form>
  );
}
