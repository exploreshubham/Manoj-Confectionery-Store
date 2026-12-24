"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth/admin";

const schema = z.object({
  store_name: z.string().trim().min(2).max(120),
  address: z.string().trim().max(300).optional().default(""),
  mobile: z.string().trim().max(30).optional().default(""),
  email: z.string().trim().email().or(z.literal("")),
  upi_id: z.string().trim().max(100),
  opening_hours: z.string().trim().max(20),
  closing_hours: z.string().trim().max(20),
  pickup_instructions: z.string().trim().max(500).optional().default(""),
  min_order_amount: z.coerce.number().min(0).default(0),
  gst_enabled: z.boolean(),
  gstin: z.string().trim().max(20).optional().default(""),
  gst_rate: z.coerce.number().min(0).max(50).default(0),
  invoice_prefix: z.string().trim().max(10).optional().default("INV"),
  invoice_footer_note: z.string().trim().max(300).optional().default(""),
  logo_url: z.string().trim().max(500).optional().default(""),
  instagram: z.string().trim().max(200).optional().default(""),
  facebook: z.string().trim().max(200).optional().default(""),
  whatsapp: z.string().trim().max(200).optional().default(""),
});

export type SettingsState = { error?: string; success?: string } | undefined;

export async function saveSettingsAction(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  await requireAdmin();
  const raw = Object.fromEntries(formData.entries());
  const parsed = schema.safeParse({
    ...raw,
    email: raw.email || "",
    gst_enabled: formData.get("gst_enabled") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.gst_enabled && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{3}$/.test(d.gstin.toUpperCase())) {
    return { error: "GST invoicing is ON — enter a valid 15-character GSTIN, or turn GST invoicing off." };
  }
  if (!d.upi_id.includes("@")) return { error: "Enter a valid UPI ID (example: name@bank)" };

  const admin = createAdminClient();
  const { error } = await admin
    .from("store_settings")
    .update({
      store_name: d.store_name,
      logo_url: d.logo_url || null,
      address: d.address,
      mobile: d.mobile,
      email: d.email,
      upi_id: d.upi_id,
      opening_hours: d.opening_hours,
      closing_hours: d.closing_hours,
      social_links: { instagram: d.instagram, facebook: d.facebook, whatsapp: d.whatsapp },
      pickup_instructions: d.pickup_instructions,
      min_order_amount: d.min_order_amount,
      gst_enabled: d.gst_enabled,
      gstin: d.gst_enabled ? d.gstin.toUpperCase() : null,
      gst_rate: d.gst_rate,
      invoice_prefix: d.invoice_prefix || "INV",
      invoice_footer_note: d.invoice_footer_note,
    })
    .eq("id", 1);
  if (error) return { error: "Could not save settings" };
  revalidatePath("/", "layout");
  revalidatePath("/admin/settings");
  return { success: "Settings saved" };
}
