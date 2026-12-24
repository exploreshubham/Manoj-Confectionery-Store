import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyWebhookSignature } from "@/lib/payments/razorpay";

export const runtime = "nodejs";

/**
 * POST /api/payments/webhook
 * Razorpay server-to-server events. Signature is checked against the RAW body
 * before anything is parsed or written. Processing is idempotent by event id.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const eventId = req.headers.get("x-razorpay-event-id");
  const admin = createAdminClient();

  const signatureValid = verifyWebhookSignature(rawBody, signature);

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Log every attempt (valid or not) for audit, but only act on valid ones.
  await admin.from("payment_webhooks").insert({
    event_id: eventId,
    event_type: event?.event ?? "unknown",
    signature_valid: signatureValid,
    payload: event,
  });

  if (!signatureValid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // Duplicate delivery guard: skip if this event was already processed.
  if (eventId) {
    const { data: prior } = await admin
      .from("payment_webhooks")
      .select("id")
      .eq("event_id", eventId)
      .not("processed_at", "is", null)
      .limit(1);
    if (prior && prior.length > 0) return NextResponse.json({ ok: true, duplicate: true });
  }

  try {
    switch (event.event) {
      case "payment.captured":
      case "order.paid": {
        const p = event.payload?.payment?.entity;
        const rzpOrderId: string | undefined = p?.order_id;
        if (!rzpOrderId || !p?.id) break;

        const { data: payment } = await admin
          .from("payments")
          .select("order_id, amount")
          .eq("razorpay_order_id", rzpOrderId)
          .maybeSingle();
        if (!payment) break;

        // Amount check: reject if the captured amount differs from the DB total.
        const capturedRupees = Number(p.amount) / 100;
        if (Math.abs(capturedRupees - Number(payment.amount)) > 0.009) {
          console.error("Amount mismatch on webhook", { rzpOrderId, capturedRupees, expected: payment.amount });
          break;
        }

        await admin.rpc("confirm_payment", {
          p_order_id: payment.order_id,
          p_razorpay_payment_id: p.id,
          p_razorpay_signature: null,
          p_method: p.method ?? null,
          p_amount: capturedRupees,
          p_raw: event,
        });
        break;
      }
      case "payment.failed": {
        const rzpOrderId: string | undefined = event.payload?.payment?.entity?.order_id;
        if (rzpOrderId) {
          await admin.from("payments").update({ status: "failed" }).eq("razorpay_order_id", rzpOrderId).eq("status", "pending");
        }
        break;
      }
      case "refund.processed": {
        const refundId: string | undefined = event.payload?.refund?.entity?.id;
        const paymentId: string | undefined = event.payload?.refund?.entity?.payment_id;
        if (paymentId) {
          const { data: pay } = await admin.from("payments").select("order_id").eq("razorpay_payment_id", paymentId).maybeSingle();
          if (pay) {
            await admin.rpc("refund_order", { p_order_id: pay.order_id, p_refund_id: refundId ?? null, p_note: "Razorpay refund processed" });
          }
        }
        break;
      }
      default:
        break;
    }

    if (eventId) {
      await admin.from("payment_webhooks").update({ processed_at: new Date().toISOString() }).eq("event_id", eventId);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Webhook processing failed", err);
    // Non-2xx makes Razorpay retry the delivery.
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
