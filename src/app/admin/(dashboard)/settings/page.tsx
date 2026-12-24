import { createAdminClient } from "@/lib/supabase/admin";
import { SettingsForm } from "@/components/admin/SettingsForm";
import type { StoreSettings } from "@/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Store Settings" };

export default async function AdminSettingsPage() {
  const admin = createAdminClient();
  const { data } = await admin.from("store_settings").select("*").eq("id", 1).maybeSingle();
  if (!data) return <div className="admin-card">Store settings row is missing. Run the migration again.</div>;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-cocoa-900">Store settings</h1>
        <p className="text-sm text-cocoa-500">These details appear on the storefront, invoices and pickup instructions.</p>
      </div>
      <SettingsForm settings={data as StoreSettings} />
    </div>
  );
}
