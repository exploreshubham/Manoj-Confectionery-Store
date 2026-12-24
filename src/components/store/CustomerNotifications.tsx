"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils";
import type { Notification } from "@/types";

/** Customer notification center — updates in real time via Supabase Realtime. */
export function CustomerNotifications() {
  const [items, setItems] = useState<Notification[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      setUserId(user.id);

      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("audience", "customer")
        .eq("customer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30);
      if (!cancelled) setItems((data ?? []) as Notification[]);

      channel = supabase
        .channel(`customer-notifications-${user.id}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: `customer_id=eq.${user.id}` },
          (payload) => {
            const n = payload.new as Notification;
            if (n.audience === "customer") setItems((prev) => [n, ...prev]);
          },
        )
        .subscribe();
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  async function markRead(id: string) {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    await createSupabaseBrowserClient().from("notifications").update({ is_read: true }).eq("id", id);
  }

  async function markAllRead() {
    if (!userId) return;
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await createSupabaseBrowserClient()
      .from("notifications")
      .update({ is_read: true })
      .eq("audience", "customer")
      .eq("customer_id", userId)
      .eq("is_read", false);
  }

  const unread = items.filter((n) => !n.is_read).length;

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold text-cocoa-900">
          <Bell className="h-4 w-4" /> Notifications
          {unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-berry px-1 text-[11px] font-bold text-white">{unread}</span>}
        </h2>
        {unread > 0 && (
          <button onClick={markAllRead} className="text-xs font-medium text-cocoa-600 hover:underline">Mark all read</button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-cocoa-500">No notifications yet.</p>
      ) : (
        <ul className="mt-3 max-h-96 space-y-2 overflow-y-auto">
          {items.map((n) => (
            <li key={n.id} className={`rounded-xl p-3 text-sm ${n.is_read ? "bg-cocoa-50/50" : "bg-gold-400/10"}`}>
              <button onClick={() => !n.is_read && markRead(n.id)} className="block w-full text-left">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-cocoa-900">{n.title}</p>
                  {!n.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-berry" />}
                </div>
                <p className="mt-0.5 text-cocoa-600">{n.message}</p>
                <p className="mt-1 text-[11px] text-cocoa-400">{formatDate(n.created_at)}</p>
              </button>
              {n.link && (
                <Link href={n.link} className="mt-1 inline-block text-xs font-semibold text-cocoa-700 underline">View order</Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
