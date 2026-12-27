import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
const schema = z.object({ orderId: z.string().uuid(), utr: z.string().trim().min(8).max(30).regex(/^[A-Za-z0-9]+$/, "Enter a valid UTR / transaction reference") });

export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in" }, { status: 401 });
  let parsed;
  try { parsed = schema.safeParse(await req.json()); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });

  const admin = createAdminClient();
  const { data: order } = await admin.from("orders").select("id, customer_id, payment_status, status").eq("id", parsed.data.orderId).maybeSingle();
  if (!order || order.customer_id !== user.id) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.payment_status !== "pending" || order.status === "cancelled") return NextResponse.json({ error: "This order is no longer awaiting payment" }, { status: 409 });

  const { data: payment } = await admin.from("payments").select("id, status").eq("order_id", order.id).eq("method", "upi").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!payment || !["pending", "failed"].includes(payment.status)) return NextResponse.json({ error: "UPI payment record not found or already submitted" }, { status: 409 });

  const { error } = await admin.from("payments").update({ method: "upi", status: "pending", raw_payload: { payment_flow: "manual_upi", upi_transaction_id: parsed.data.utr, submitted_at: new Date().toISOString() } }).eq("id", payment.id);
  if (error) { console.error("UPI reference update failed", error); return NextResponse.json({ error: "Could not save transaction reference" }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
