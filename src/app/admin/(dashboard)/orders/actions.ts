"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth/admin";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import type { OrderStatus } from "@/types";

const ALLOWED: OrderStatus[] = ["confirmed", "preparing", "ready_for_pickup", "picked_up", "cancelled"];

export async function updateOrderStatusAction(orderId: string, status: OrderStatus) {
  await requireAdmin();
  if (!ALLOWED.includes(status)) throw new Error("Invalid status");
  const admin = createAdminClient();

  const { data: order } = await admin.from("orders").select("id, order_number, status, payment_status, customer_id").eq("id", orderId).maybeSingle();
  if (!order) throw new Error("Order not found");

  if (status === "cancelled") {
    await admin.rpc("cancel_order", { p_order_id: orderId, p_reason: "Cancelled by store", p_restock: true });
  } else {
    if (order.payment_status !== "paid") throw new Error("Only paid orders can move forward");
    await admin
      .from("orders")
      .update({ status, picked_up_at: status === "picked_up" ? new Date().toISOString() : null })
      .eq("id", orderId)
      .neq("status", "cancelled");
    await admin.from("notifications").insert({
      audience: "customer",
      customer_id: order.customer_id,
      type: "order_status",
      title: `Order ${ORDER_STATUS_LABELS[status]}`,
      message: `Your order ${order.order_number} is now: ${ORDER_STATUS_LABELS[status]}.`,
      link: `/orders/${orderId}`,
    });
  }
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
}

export async function refundOrderAction(orderId: string) {
  await requireAdmin();
  const admin = createAdminClient();
  await admin.rpc("refund_order", { p_order_id: orderId, p_refund_id: null, p_note: "Refund marked by store" });
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
}

export async function expireUnpaidAction() {
  await requireAdmin();
  const admin = createAdminClient();
  await admin.rpc("expire_unpaid_orders");
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
}
