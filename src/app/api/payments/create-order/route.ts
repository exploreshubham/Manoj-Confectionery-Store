import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRazorpayOrder } from "@/lib/payments/razorpay";

export const runtime = "nodejs";

const bodySchema = z.object({
  customer: z.object({
    customer_name: z.string().trim().min(2).max(100),
    customer_mobile: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
    customer_address: z.string().trim().min(5).max(300),
    customer_city: z.string().trim().min(2).max(60),
    customer_pincode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
  }),
  items: z
    .array(z.object({ product_id: z.string().uuid(), quantity: z.number().int().min(1).max(50) }))
    .min(1)
    .max(100),
  coupon: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(300).optional(),
});

/**
 * POST /api/payments/create-order
 * 1. Requires a logged-in customer.
 * 2. place_order() validates stock and prices SERVER-SIDE and reserves stock atomically.
 * 3. Creates a Razorpay order for the DB total (amount in paise).
 * The client never supplies a price or payable amount.
 */
export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in to checkout" }, { status: 401 });

  let parsed;
  try {
    parsed = bodySchema.safeParse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Keep the customer profile in sync with the checkout details.
  await admin.from("customers").upsert({
    id: user.id,
    full_name: parsed.data.customer.customer_name,
    mobile: parsed.data.customer.customer_mobile,
    address: parsed.data.customer.customer_address,
    city: parsed.data.customer.customer_city,
    pincode: parsed.data.customer.customer_pincode,
  });

  const { data: order, error: placeErr } = await admin.rpc("place_order", {
    p_customer_id: user.id,
    p_customer: parsed.data.customer,
    p_items: parsed.data.items,
    p_coupon: parsed.data.coupon ?? null,
    p_notes: parsed.data.notes ?? null,
  });

  if (placeErr) {
    const msg = placeErr.message ?? "";
    if (msg.includes("INSUFFICIENT_STOCK")) return NextResponse.json({ error: "One or more items are out of stock" }, { status: 409 });
    if (msg.includes("PRODUCT_UNAVAILABLE")) return NextResponse.json({ error: "A product in your cart is no longer available" }, { status: 409 });
    if (msg.includes("MIN_ORDER_NOT_MET")) return NextResponse.json({ error: "Order is below the minimum amount" }, { status: 400 });
    console.error("place_order failed", placeErr);
    return NextResponse.json({ error: "Could not place order. Please try again." }, { status: 500 });
  }

  const orderRow = order as { id: string; order_number: string; total_amount: number };
  const amountPaise = Math.round(Number(orderRow.total_amount) * 100);

  try {
    const rzpOrder = await createRazorpayOrder({
      amountPaise,
      receipt: orderRow.order_number,
      notes: { order_id: orderRow.id, order_number: orderRow.order_number },
    });

    await admin.from("payments").insert({
      order_id: orderRow.id,
      razorpay_order_id: rzpOrder.id,
      amount: orderRow.total_amount,
      status: "pending",
    });

    return NextResponse.json({
      orderId: orderRow.id,
      orderNumber: orderRow.order_number,
      razorpayOrderId: rzpOrder.id,
      amountPaise,
      currency: "INR",
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error("Razorpay order creation failed", err);
    // Release the reservation so stock is not locked by an order that never got a payment.
    await admin.rpc("cancel_order", { p_order_id: orderRow.id, p_reason: "Payment gateway error", p_restock: true });
    return NextResponse.json({ error: "Payment could not be started. Please try again." }, { status: 502 });
  }
}
