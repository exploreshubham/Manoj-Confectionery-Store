import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  customer_name: z.string().trim().min(2).max(100),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/),
  order_id: z.string().uuid().nullable().optional(),
  category: z.enum(["complaint", "product_query", "payment_issue", "order_issue", "refund_request", "feedback", "suggestion"]),
  subject: z.string().trim().min(3).max(150),
  description: z.string().trim().min(5).max(2000),
  image_url: z
    .string()
    .url()
    .refine((u) => u.startsWith("https://") && (!process.env.NEXT_PUBLIC_SUPABASE_URL || u.startsWith(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/`)), "Image must be uploaded to store storage")
    .nullable()
    .optional(),
});

export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in to submit" }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });

  // If an order is referenced, make sure it belongs to this customer.
  if (parsed.data.order_id) {
    const { data: order } = await supabase.from("orders").select("id").eq("id", parsed.data.order_id).eq("customer_id", user.id).maybeSingle();
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("complaints")
    .insert({
      customer_id: user.id,
      customer_name: parsed.data.customer_name,
      mobile: parsed.data.mobile,
      order_id: parsed.data.order_id ?? null,
      category: parsed.data.category,
      subject: parsed.data.subject,
      description: parsed.data.description,
      image_url: parsed.data.image_url ?? null,
    })
    .select("id, ticket_number")
    .single();
  if (error || !data) {
    console.error("complaint insert failed", error);
    return NextResponse.json({ error: "Could not submit your complaint" }, { status: 500 });
  }

  await admin.rpc("notify_admin", {
    p_type: "new_complaint",
    p_title: `New ${parsed.data.category.replace("_", " ")}: ${parsed.data.subject}`,
    p_message: `${parsed.data.customer_name} (${parsed.data.mobile}) — Ticket ${data.ticket_number}`,
    p_link: "/admin/complaints",
  });

  return NextResponse.json({ id: data.id, ticket_number: data.ticket_number });
}
