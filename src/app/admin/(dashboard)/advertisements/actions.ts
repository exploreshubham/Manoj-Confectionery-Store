"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth/admin";

export type AdState = { error?: string; success?: string } | undefined;

export async function saveAdvertisementAction(_prev: AdState, formData: FormData): Promise<AdState> {
  await requireAdmin();
  const id = (formData.get("id") as string) || null;
  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 2) return { error: "Title is required" };

  const startsAt = formData.get("starts_at") ? new Date(String(formData.get("starts_at"))).toISOString() : null;
  const endsAt = formData.get("ends_at") ? new Date(String(formData.get("ends_at"))).toISOString() : null;
  if (startsAt && endsAt && new Date(endsAt) < new Date(startsAt)) return { error: "End date must be after start date" };

  const payload = {
    title,
    description: String(formData.get("description") ?? "").trim() || null,
    discount_text: String(formData.get("discount_text") ?? "").trim() || null,
    image_url: String(formData.get("image_url") ?? "").trim() || null,
    link_url: String(formData.get("link_url") ?? "").trim() || null,
    position: (["hero", "strip", "sidebar"].includes(String(formData.get("position"))) ? formData.get("position") : "hero") as "hero" | "strip" | "sidebar",
    starts_at: startsAt,
    ends_at: endsAt,
    is_active: formData.get("is_active") === "on",
    sort_order: Number(formData.get("sort_order") ?? 0) || 0,
  };

  const admin = createAdminClient();
  const { error } = id
    ? await admin.from("advertisements").update(payload).eq("id", id)
    : await admin.from("advertisements").insert(payload);
  if (error) return { error: "Could not save advertisement" };

  revalidatePath("/");
  revalidatePath("/admin/advertisements");
  return { success: id ? "Advertisement updated" : "Advertisement created" };
}

export async function deleteAdvertisementAction(id: string) {
  await requireAdmin();
  const admin = createAdminClient();
  await admin.from("advertisements").delete().eq("id", id);
  revalidatePath("/");
  revalidatePath("/admin/advertisements");
}

export async function toggleAdvertisementAction(id: string, active: boolean) {
  await requireAdmin();
  const admin = createAdminClient();
  await admin.from("advertisements").update({ is_active: active }).eq("id", id);
  revalidatePath("/");
  revalidatePath("/admin/advertisements");
}
