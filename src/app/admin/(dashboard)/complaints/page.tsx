import { createAdminClient } from "@/lib/supabase/admin";
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUS_COLORS, COMPLAINT_STATUS_LABELS } from "@/lib/constants";
import { cn, formatDate } from "@/lib/utils";
import { ComplaintReplyPanel } from "@/components/admin/ComplaintReplyPanel";
import type { Complaint, ComplaintStatus } from "@/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Complaints" };

export default async function AdminComplaintsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const admin = createAdminClient();
  let query = admin.from("complaints").select("*, complaint_replies(*), orders(order_number)").order("created_at", { ascending: false }).limit(100);
  if (status) query = query.eq("status", status);
  const { data } = await query;
  const complaints = (data ?? []) as unknown as Complaint[];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-cocoa-900">Complaints &amp; support</h1>
        <p className="text-sm text-cocoa-500">New tickets from the customer website appear here in real time.</p>
      </div>

      <form className="flex flex-wrap gap-2">
        <select name="status" defaultValue={status ?? ""} className="input w-auto">
          <option value="">All statuses</option>
          {(Object.keys(COMPLAINT_STATUS_LABELS) as ComplaintStatus[]).map((s) => (
            <option key={s} value={s}>{COMPLAINT_STATUS_LABELS[s]}</option>
          ))}
        </select>
        <button className="btn-secondary btn-sm">Filter</button>
      </form>

      {complaints.length === 0 && <div className="admin-card text-center text-sm text-cocoa-500">No complaints found.</div>}

      <div className="space-y-4">
        {complaints.map((c) => (
          <article key={c.id} className="admin-card grid gap-5 lg:grid-cols-5">
            <div className="space-y-2 text-sm lg:col-span-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-cocoa-700">{c.ticket_number}</span>
                <span className={cn("badge", COMPLAINT_STATUS_COLORS[c.status])}>{COMPLAINT_STATUS_LABELS[c.status]}</span>
                <span className="text-xs text-cocoa-400">{formatDate(c.created_at)}</span>
              </div>
              <h2 className="font-semibold text-cocoa-900">{c.subject}</h2>
              <p className="text-xs text-cocoa-500">
                {c.customer_name} · {c.mobile} · {COMPLAINT_CATEGORIES.find((x) => x.value === c.category)?.label ?? c.category}
                {c.orders?.order_number ? ` · Order ${c.orders.order_number}` : ""}
              </p>
              <p className="whitespace-pre-wrap text-cocoa-700">{c.description}</p>
              {c.image_url && <a href={c.image_url} target="_blank" rel="noreferrer" className="text-xs font-medium text-cocoa-600 underline">View attachment</a>}
              {c.complaint_replies && c.complaint_replies.length > 0 && (
                <ul className="space-y-1.5 pt-2">
                  {c.complaint_replies.map((r) => (
                    <li key={r.id} className={`rounded-lg p-2 text-xs ${r.author_type === "admin" ? "bg-gold-400/10" : "bg-cocoa-50"}`}>
                      <span className="font-semibold">{r.author_type === "admin" ? "Store" : c.customer_name}:</span> {r.message}
                      <span className="ml-2 text-cocoa-400">{formatDate(r.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="lg:col-span-2 lg:border-l lg:border-cocoa-100 lg:pl-5">
              <ComplaintReplyPanel complaintId={c.id} customerId={c.customer_id} status={c.status} ticketNumber={c.ticket_number} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
