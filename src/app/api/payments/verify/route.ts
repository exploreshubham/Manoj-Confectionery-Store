import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyPaymentSignature } from "@/lib/payments/razorpay";

export const runtime = "nodejs";

/**
 * POST /api/payments/verify
 * Called by the browser after the Razorpay checkout handler returns.
 * The browser's success callback is NOT proof of payment. We only mark an order
 * paid after the HMAC signature checks out. The webhook is the authoritative backup.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
    order_id?: string;
  } | null;

  if (!body?.razorpay_order_id || !body.razorpay_payment_id || !body.razorpay_signature || !body.order_id) {
    return NextResponse.json({ error: "Missing payment details" }, { status: 400 });
  }

  const valid = verifyPaymentSignature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature);
  if (!valid) {
    return NextResponse.json({ error: "Payment verification failed" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Make sure the Razorpay order really belongs to this internal order.
  const { data: payment } = await admin
    .from("payments")
    .select("order_id, amount")
    .eq("razorpay_order_id", body.razorpay_order_id)
    .maybeSingle();

  if (!payment || payment.order_id !== body.order_id) {
    return NextResponse.json({ error: "Order mismatch" }, { status: 400 });
  }

  const { error } = await admin.rpc("confirm_payment", {
    p_order_id: body.order_id,
    p_razorpay_payment_id: body.razorpay_payment_id,
    p_razorpay_signature: body.razorpay_signature,
    p_method: null,
    p_amount: payment.amount,
    p_raw: null,
  });

  if (error) {
    console.error("confirm_payment failed", error);
    return NextResponse.json({ error: "Could not confirm payment" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, orderId: body.order_id });
}
