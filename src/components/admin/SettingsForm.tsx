"use client";

import { useActionState } from "react";
import { saveSettingsAction } from "@/app/admin/(dashboard)/settings/actions";
import type { StoreSettings } from "@/types";

export function SettingsForm({ settings }: { settings: StoreSettings }) {
  const [state, action, pending] = useActionState(saveSettingsAction, undefined);
  const social = settings.social_links ?? {};

  return (
    <form action={action} className="space-y-6">
      <section className="admin-card space-y-4">
        <h2 className="font-semibold text-cocoa-900">Store details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label" htmlFor="store_name">Store name *</label><input id="store_name" name="store_name" required defaultValue={settings.store_name} className="input" /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="address">Store address</label><textarea id="address" name="address" rows={2} defaultValue={settings.address} className="input" /></div>
          <div><label className="label" htmlFor="mobile">Store mobile number</label><input id="mobile" name="mobile" defaultValue={settings.mobile} className="input" /></div>
          <div><label className="label" htmlFor="email">Store email</label><input id="email" name="email" type="email" defaultValue={settings.email} className="input" /></div>
          <div><label className="label" htmlFor="logo_url">Logo URL</label><input id="logo_url" name="logo_url" defaultValue={settings.logo_url ?? ""} className="input" placeholder="https://…" /></div>
          <div><label className="label" htmlFor="upi_id">UPI ID *</label><input id="upi_id" name="upi_id" required defaultValue={settings.upi_id} className="input" /></div>
          <div><label className="label" htmlFor="opening_hours">Opening time</label><input id="opening_hours" name="opening_hours" type="time" defaultValue={settings.opening_hours} className="input" /></div>
          <div><label className="label" htmlFor="closing_hours">Closing time</label><input id="closing_hours" name="closing_hours" type="time" defaultValue={settings.closing_hours} className="input" /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="pickup_instructions">Store pickup instructions</label><textarea id="pickup_instructions" name="pickup_instructions" rows={2} defaultValue={settings.pickup_instructions} className="input" /></div>
          <div><label className="label" htmlFor="min_order_amount">Minimum order amount (₹)</label><input id="min_order_amount" name="min_order_amount" type="number" min="0" step="1" defaultValue={settings.min_order_amount} className="input" /></div>
        </div>
      </section>

      <section className="admin-card space-y-4">
        <h2 className="font-semibold text-cocoa-900">Invoice &amp; GST</h2>
        <p className="text-xs text-cocoa-500">Turn GST invoicing ON only if the store is actually GST-registered. Never enter a GSTIN you do not hold.</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="gst_enabled" defaultChecked={settings.gst_enabled} className="h-4 w-4 accent-cocoa-800" /> GST invoicing enabled (store is GST-registered)</label>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><label className="label" htmlFor="gstin">GSTIN</label><input id="gstin" name="gstin" defaultValue={settings.gstin ?? ""} className="input uppercase" maxLength={15} placeholder="Leave blank if not registered" /></div>
          <div><label className="label" htmlFor="gst_rate">GST rate (%)</label><input id="gst_rate" name="gst_rate" type="number" min="0" max="50" step="0.01" defaultValue={settings.gst_rate} className="input" /></div>
          <div><label className="label" htmlFor="invoice_prefix">Invoice prefix</label><input id="invoice_prefix" name="invoice_prefix" defaultValue={settings.invoice_prefix} className="input" maxLength={10} /></div>
          <div className="sm:col-span-3"><label className="label" htmlFor="invoice_footer_note">Invoice footer note</label><input id="invoice_footer_note" name="invoice_footer_note" defaultValue={settings.invoice_footer_note} className="input" /></div>
        </div>
        <p className="rounded-lg bg-cocoa-50 px-3 py-2 text-[11px] text-cocoa-600">
          Payment gateway keys (Razorpay Key ID, Key Secret, Webhook Secret) are configured only as server environment variables and are never stored or shown in the browser.
        </p>
      </section>

      <section className="admin-card space-y-4">
        <h2 className="font-semibold text-cocoa-900">Social media links</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><label className="label" htmlFor="instagram">Instagram URL</label><input id="instagram" name="instagram" defaultValue={(social as Record<string, string>).instagram ?? ""} className="input" /></div>
          <div><label className="label" htmlFor="facebook">Facebook URL</label><input id="facebook" name="facebook" defaultValue={(social as Record<string, string>).facebook ?? ""} className="input" /></div>
          <div><label className="label" htmlFor="whatsapp">WhatsApp number / link</label><input id="whatsapp" name="whatsapp" defaultValue={(social as Record<string, string>).whatsapp ?? ""} className="input" /></div>
        </div>
      </section>

      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state?.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
      <button disabled={pending} className="btn-primary">{pending ? "Saving..." : "Save settings"}</button>
    </form>
  );
}
