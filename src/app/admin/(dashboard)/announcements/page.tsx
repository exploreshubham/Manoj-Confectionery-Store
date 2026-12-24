import { createAdminClient } from "@/lib/supabase/admin";
import { AnnouncementManager } from "@/components/admin/AnnouncementManager";
import type { Announcement } from "@/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Announcements" };

export default async function AdminAnnouncementsPage() {
  const admin = createAdminClient();
  const { data } = await admin.from("announcements").select("*").order("created_at", { ascending: false });
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-cocoa-900">Official announcements</h1>
        <p className="text-sm text-cocoa-500">Active announcements show on the storefront header and homepage.</p>
      </div>
      <AnnouncementManager items={(data ?? []) as Announcement[]} />
    </div>
  );
}
