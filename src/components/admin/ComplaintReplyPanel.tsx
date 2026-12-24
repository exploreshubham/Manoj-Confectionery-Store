"use client";

import { useState } from "react";
import { toast } from "sonner";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ComplaintStatus } from "@/types";

export function ComplaintReplyPanel({
  complaintId,
  customerId,
  status,
  ticketNumber,
}: {
  complaintId: string;
  customerId: string | null;
  status: ComplaintStatus;
  ticketNumber: string;
}) {
  const [message, setMessage] = useState("");
  const [current, setCurrent] = useState<ComplaintStatus>(status);
  const [busy, setBusy] = useState(false);

  async function sendReply() {
    if (!message.trim()) return;
    setBusy(true);
    const supabase = createSupabaseBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { error: replyErr } = await supabase.from("complaint_replies").insert({
      complaint_id: complaintId,
      author_type: "admin",
      author_id: user?.id ?? null,
      message: message.trim(),
    });
    if (replyErr) {
      toast.error("Could not send reply");
      setBusy(false);
      return;
    }
    await supabase.from("complaints").update({ admin_reply: message.trim(), status: current === "new" ? "in_review" : current }).eq("id", complaintId);
    if (customerId) {
      await supabase.from("notifications").insert({
        audience: "customer",
        customer_id: customerId,
        type: "complaint_reply",
        title: `Reply on ${ticketNumber}`,
        message: message.trim().slice(0, 180),
        link: "/support",
      });
    }
    setMessage("");
    setCurrent((c) => (c === "new" ? "in_review" : c));
    toast.success("Reply sent");
    setBusy(false);
  }

  async function changeStatus(next: ComplaintStatus) {
    setCurrent(next);
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.from("complaints").update({ status: next }).eq("id", complaintId);
    if (error) toast.error("Could not update status");
    else toast.success("Status updated");
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="label" htmlFor={`status-${complaintId}`}>Status</label>
        <select id={`status-${complaintId}`} value={current} onChange={(e) => changeStatus(e.target.value as ComplaintStatus)} className="input">
          {(["new", "in_review", "processing", "resolved", "closed"] as ComplaintStatus[]).map((s) => (
            <option key={s} value={s}>{s.replace("_", " ")}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`reply-${complaintId}`}>Reply to customer</label>
        <textarea id={`reply-${complaintId}`} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} className="input" placeholder="Write your response..." />
        <button onClick={sendReply} disabled={busy || !message.trim()} className="btn-primary btn-sm mt-2">{busy ? "Sending..." : "Send reply"}</button>
      </div>
      <p className="text-[11px] text-cocoa-400">Flow: New → In Review → Processing → Resolved → Closed</p>
    </div>
  );
}
