import { createAdminClient } from "@/lib/supabase/admin";
import { AdvertisementManager } from "@/components/admin/AdvertisementManager";
import type { Advertisement } from "@/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Advertisements" };

export default async function AdminAdsPage() {
  const admin = createAdminClient();
  const { data } = await admin.from("advertisements").select("*").order("sort_order").order("created_at", { ascending: false });
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-cocoa-900">Advertisements</h1>
        <p className="text-sm text-cocoa-500">Active banners appear on the customer homepage within the schedule you set.</p>
      </div>
      <AdvertisementManager ads={(data ?? []) as Advertisement[]} />
    </div>
  );
}
