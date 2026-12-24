import { createAdminClient } from "@/lib/supabase/admin";
import { formatINR } from "@/lib/utils";
import { DashboardCharts, type ChartData } from "@/components/admin/DashboardCharts";
import { AlertTriangle, IndianRupee, Package, ShoppingCart, Users, MessageSquare, Clock, CheckCircle2, XCircle, CalendarDays } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

function istDayStart(daysAgo = 0) {
  const now = new Date();
  const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000);
  ist.setHours(0, 0, 0, 0);
  ist.setDate(ist.getDate() - daysAgo);
  // convert back to UTC instant for the IST midnight
  return new Date(ist.getTime() - (330 + now.getTimezoneOffset()) * 60000);
}

export default async function AdminDashboardPage() {
  const admin = createAdminClient();
  const [ordersRes, productsRes, customersRes, complaintsRes] = await Promise.all([
    admin.from("orders").select("id, order_number, total_amount, status, payment_status, placed_at, customer_name, payment_method"),
    admin.from("products").select("id, name, stock_quantity, low_stock_threshold, is_active"),
    admin.from("customers").select("id", { count: "exact", head: true }),
    admin.from("complaints").select("id, status", { count: "exact" }),
  ]);

  const orders = ordersRes.data ?? [];
  const products = productsRes.data ?? [];
  const complaints = complaintsRes.data ?? [];

  const paidOrders = orders.filter((o) => o.payment_status === "paid" || o.payment_status === "refund_pending" || o.payment_status === "refunded");
  const completed = orders.filter((o) => o.status === "picked_up");
  const cancelled = orders.filter((o) => o.status === "cancelled");
  const pending = orders.filter((o) => ["pending_payment", "payment_successful", "confirmed", "preparing", "ready_for_pickup"].includes(o.status));
  const pendingPayments = orders.filter((o) => o.payment_status === "pending");
  const lowStock = products.filter((p) => p.is_active && p.stock_quantity <= p.low_stock_threshold);
  const openComplaints = complaints.filter((c) => c.status !== "closed" && c.status !== "resolved");

  const startOfToday = istDayStart(0);
  const todayOrders = orders.filter((o) => new Date(o.placed_at) >= startOfToday);
  const totalSales = paidOrders.reduce((n, o) => n + Number(o.total_amount), 0);
  const todaySales = todayOrders.filter((o) => o.payment_status === "paid").reduce((n, o) => n + Number(o.total_amount), 0);

  // Daily sales (last 14 days)
  const daily: ChartData["daily"] = [];
  for (let i = 13; i >= 0; i--) {
    const from = istDayStart(i);
    const to = istDayStart(i - 1);
    const sum = orders
      .filter((o) => o.payment_status === "paid" && new Date(o.placed_at) >= from && new Date(o.placed_at) < to)
      .reduce((n, o) => n + Number(o.total_amount), 0);
    daily.push({ label: from.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }), value: Math.round(sum * 100) / 100 });
  }

  // Monthly sales (last 6 months)
  const monthly: ChartData["monthly"] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const from = new Date(d);
    const to = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const sum = orders
      .filter((o) => o.payment_status === "paid" && new Date(o.placed_at) >= from && new Date(o.placed_at) < to)
      .reduce((n, o) => n + Number(o.total_amount), 0);
    monthly.push({ label: from.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }), value: Math.round(sum * 100) / 100 });
  }

  // Yearly sales (last 4 years)
  const yearly: ChartData["yearly"] = [];
  const thisYear = new Date().getFullYear();
  for (let y = thisYear - 3; y <= thisYear; y++) {
    const sum = orders.filter((o) => o.payment_status === "paid" && new Date(o.placed_at).getFullYear() === y).reduce((n, o) => n + Number(o.total_amount), 0);
    yearly.push({ label: String(y), value: Math.round(sum * 100) / 100 });
  }

  // Top products + category sales
  const { data: itemRows } = await admin
    .from("order_items")
    .select("product_name, quantity, line_total, orders!inner(payment_status), products(categories(name))")
    .neq("orders.payment_status", "failed");
  const soldMap = new Map<string, { name: string; qty: number; revenue: number }>();
  const catMap = new Map<string, number>();
  for (const row of (itemRows ?? []) as unknown as { product_name: string; quantity: number; line_total: number; products: { categories: { name: string } | null } | null }[]) {
    const cur = soldMap.get(row.product_name) ?? { name: row.product_name, qty: 0, revenue: 0 };
    cur.qty += row.quantity;
    cur.revenue += Number(row.line_total);
    soldMap.set(row.product_name, cur);
    const cat = row.products?.categories?.name ?? "Other";
    catMap.set(cat, (catMap.get(cat) ?? 0) + Number(row.line_total));
  }
  const topProducts = [...soldMap.values()].sort((a, b) => b.qty - a.qty).slice(0, 8);
  const categorySales = [...catMap.entries()].map(([label, value]) => ({ label, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);

  const chartData: ChartData = { daily, monthly, yearly, topProducts, categorySales };

  const stats = [
    { label: "Total Sales", value: formatINR(totalSales), icon: IndianRupee, tone: "bg-emerald-50 text-emerald-700" },
    { label: "Today's Sales", value: formatINR(todaySales), icon: CalendarDays, tone: "bg-emerald-50 text-emerald-700" },
    { label: "Total Orders", value: String(orders.length), icon: ShoppingCart, tone: "bg-blue-50 text-blue-700" },
    { label: "Today's Orders", value: String(todayOrders.length), icon: Clock, tone: "bg-blue-50 text-blue-700" },
    { label: "Pending Orders", value: String(pending.length), icon: Clock, tone: "bg-amber-50 text-amber-700" },
    { label: "Completed Orders", value: String(completed.length), icon: CheckCircle2, tone: "bg-green-50 text-green-700" },
    { label: "Cancelled Orders", value: String(cancelled.length), icon: XCircle, tone: "bg-red-50 text-red-700" },
    { label: "Total Customers", value: String(customersRes.count ?? 0), icon: Users, tone: "bg-purple-50 text-purple-700" },
    { label: "Total Products", value: String(products.length), icon: Package, tone: "bg-cocoa-50 text-cocoa-700" },
    { label: "Low Stock Products", value: String(lowStock.length), icon: AlertTriangle, tone: "bg-orange-50 text-orange-700" },
    { label: "Total Complaints", value: String(complaints.length), icon: MessageSquare, tone: "bg-rose-50 text-rose-700" },
    { label: "Pending Payments", value: String(pendingPayments.length), icon: Clock, tone: "bg-amber-50 text-amber-700" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-cocoa-900">Dashboard overview</h1>
        <p className="text-sm text-cocoa-500">Live store performance — refreshes every time you open this page.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="admin-card">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-cocoa-500">{s.label}</p>
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${s.tone}`}><s.icon className="h-4 w-4" /></span>
            </div>
            <p className="mt-2 text-xl font-bold text-cocoa-900 sm:text-2xl">{s.value}</p>
          </div>
        ))}
      </div>

      {lowStock.length > 0 && (
        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-800">
          <p className="font-semibold"><AlertTriangle className="mr-1 inline h-4 w-4" /> Low stock alert</p>
          <p className="mt-1">{lowStock.slice(0, 8).map((p) => `${p.name} (${p.stock_quantity})`).join(", ")}{lowStock.length > 8 ? ` +${lowStock.length - 8} more` : ""}</p>
        </div>
      )}

      <DashboardCharts data={chartData} />
    </div>
  );
}
