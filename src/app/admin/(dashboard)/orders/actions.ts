// import { NextResponse } from "next/server";
// import { z } from "zod";
// import { createSupabaseServerClient } from "@/lib/supabase/server";
// import { createAdminClient } from "@/lib/supabase/admin";

// export const runtime = "nodejs";

// const bodySchema = z.object({
//   customer: z.object({
//     customer_name: z.string().trim().min(2).max(100),
//     customer_mobile: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
//     customer_address: z.string().trim().min(5).max(300),
//     customer_city: z.string().trim().min(2).max(60),
//     customer_pincode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
//   }),
//   items: z
//     .array(z.object({ product_id: z.string().uuid(), quantity: z.number().int().min(1).max(50) }))
//     .min(1)
//     .max(100),
//   coupon: z.string().trim().max(40).optional(),
//   notes: z.string().trim().max(300).optional(),
// });

// /**
//  * POST /api/payments/create-order
//  * 1. Requires a logged-in customer.
//  * 2. place_order() validates stock and prices SERVER-SIDE and reserves stock atomically.
//  * 3. Creates a pending manual UPI payment record for the DB total.
//  * The client never supplies a price or payable amount.
//  */
// export async function POST(req: Request) {
//   const supabase = await createSupabaseServerClient();
//   const {
//     data: { user },
//   } = await supabase.auth.getUser();
//   if (!user) return NextResponse.json({ error: "Please log in to checkout" }, { status: 401 });

//   let parsed;
//   try {
//     parsed = bodySchema.safeParse(await req.json());
//   } catch {
//     return NextResponse.json({ error: "Invalid request" }, { status: 400 });
//   }
//   if (!parsed.success) {
//     return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
//   }

//   const admin = createAdminClient();

//   // Keep the customer profile in sync with the checkout details.
//   await admin.from("customers").upsert({
//     id: user.id,
//     full_name: parsed.data.customer.customer_name,
//     mobile: parsed.data.customer.customer_mobile,
//     address: parsed.data.customer.customer_address,
//     city: parsed.data.customer.customer_city,
//     pincode: parsed.data.customer.customer_pincode,
//   });

//   const { data: order, error: placeErr } = await admin.rpc("place_order", {
//     p_customer_id: user.id,
//     p_customer: parsed.data.customer,
//     p_items: parsed.data.items,
//     p_coupon: parsed.data.coupon ?? null,
//     p_notes: parsed.data.notes ?? null,
//   });

//   if (placeErr) {
//     const msg = placeErr.message ?? "";
//     if (msg.includes("INSUFFICIENT_STOCK")) return NextResponse.json({ error: "One or more items are out of stock" }, { status: 409 });
//     if (msg.includes("PRODUCT_UNAVAILABLE")) return NextResponse.json({ error: "A product in your cart is no longer available" }, { status: 409 });
//     if (msg.includes("MIN_ORDER_NOT_MET")) return NextResponse.json({ error: "Order is below the minimum amount" }, { status: 400 });
//     console.error("place_order failed", placeErr);
//     return NextResponse.json({ error: "Could not place order. Please try again." }, { status: 500 });
//   }

//   const orderRow = order as { id: string; order_number: string; total_amount: number };
//   const { error: paymentInsertError } = await admin.from("payments").insert({
//     order_id: orderRow.id,
//     amount: orderRow.total_amount,
//     currency: "INR",
//     method: "upi",
//     status: "pending",
//     raw_payload: { payment_flow: "manual_upi" },
//   });
//   if (paymentInsertError) {
//     console.error("Manual UPI payment record insert failed", paymentInsertError);
//     await admin.rpc("cancel_order", { p_order_id: orderRow.id, p_reason: "Payment record could not be created", p_restock: true });
//     return NextResponse.json({ error: "Could not start payment. Please try again." }, { status: 500 });
//   }

//   return NextResponse.json({ orderId: orderRow.id, orderNumber: orderRow.order_number, amount: Number(orderRow.total_amount), currency: "INR" });
// }

"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import type { OrderStatus } from "@/types";

// Release unpaid orders
export async function expireUnpaidAction(): Promise<number> {
  await requireAdmin();

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("expire_unpaid_orders");

  if (error) throw new Error(error.message);

  revalidatePath("/admin/orders");
  revalidatePath("/admin");

  return Number(data ?? 0);
}

// Update order status
export async function updateOrderStatusAction(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  await requireAdmin();

  const admin = createAdminClient();

  if (status === "cancelled") {
    const { error } = await admin.rpc("cancel_order", {
      p_order_id: orderId,
      p_reason: "Cancelled by admin",
      p_restock: true,
    });

    if (error) throw new Error(error.message);
  } else {
    const { error } = await admin
      .from("orders")
      .update({ status })
      .eq("id", orderId);

    if (error) throw new Error(error.message);
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

// Refund order
export async function refundOrderAction(orderId: string): Promise<void> {
  await requireAdmin();

  const admin = createAdminClient();

  const { error } = await admin.rpc("refund_order", {
    p_order_id: orderId,
    p_refund_id: null,
    p_note: "Refund marked by admin",
  });

  if (error) throw new Error(error.message);

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

// Approve UPI payment
export async function approveUpiPaymentAction(
  orderId: string
): Promise<void> {
  await requireAdmin();

  const admin = createAdminClient();

  const { data: payment, error: paymentError } = await admin
    .from("payments")
    .select("id, amount, raw_payload")
    .eq("order_id", orderId)
    .eq("method", "upi")
    .eq("status", "pending")
    .maybeSingle();

  if (paymentError || !payment) {
    throw new Error("Pending UPI payment not found");
  }

  const payload = (payment.raw_payload ?? {}) as Record<string, unknown>;
  const utr = payload.upi_transaction_id;

  if (typeof utr !== "string" || !utr.trim()) {
    throw new Error("UPI transaction reference missing");
  }

  const { error } = await admin.rpc("confirm_payment", {
    p_order_id: orderId,
    p_razorpay_payment_id: utr.trim(),
    p_razorpay_signature: null,
    p_method: "upi",
    p_amount: payment.amount,
    p_raw: payment.raw_payload,
  });

  if (error) throw new Error(error.message);

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

// Reject UPI payment
export async function rejectUpiPaymentAction(
  orderId: string
): Promise<void> {
  await requireAdmin();

  const admin = createAdminClient();

  const { error } = await admin
    .from("payments")
    .update({ status: "failed" })
    .eq("order_id", orderId)
    .eq("method", "upi")
    .eq("status", "pending");

  if (error) throw new Error(error.message);

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}