import { requireAdmin } from "@/lib/auth/admin";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  const { admin, user } = await requireAdmin();
  return <AdminShell adminName={admin.full_name ?? user.email ?? "Admin"}>{children}</AdminShell>;
}
