"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth/admin";

export type AnnState = { error?: string; success?: string } | undefined;

export async function createAnnouncementAction(_prev: AnnState, formData: FormData): Promise<AnnState> {
  await requireAdmin();
  const title = String(formData.get("title") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  if (title.length < 2 || message.length < 2) return { error: "Title and message are required" };
  const admin = createAdminClient();
  const { error } = await admin.from("announcements").insert({
    title,
    message,
    type: String(formData.get("type") ?? "general"),
    is_active: formData.get("is_active") === "on",
  });
  if (error) return { error: "Could not create announcement" };
  revalidatePath("/admin/announcements");
  revalidatePath("/");
  return { success: "Announcement published" };
}

export async function updateAnnouncementAction(id: string, data: { title: string; message: string; type: string; is_active: boolean }) {
  await requireAdmin();
  const admin = createAdminClient();
  await admin.from("announcements").update(data).eq("id", id);
  revalidatePath("/admin/announcements");
  revalidatePath("/");
}

export async function deleteAnnouncementAction(id: string) {
  await requireAdmin();
  const admin = createAdminClient();
  await admin.from("announcements").delete().eq("id", id);
  revalidatePath("/admin/announcements");
  revalidatePath("/");
}
