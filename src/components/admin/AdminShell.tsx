"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, LayoutDashboard, Megaphone, Package, Receipt, Settings, ShoppingCart, Star, Store, Users, MessageSquare, Tag, LogOut, Volume2, VolumeX, Check, Trash2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn, formatDate } from "@/lib/utils";
import type { Notification } from "@/types";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/categories", label: "Categories", icon: Tag },
  { href: "/admin/invoices", label: "Invoices", icon: Receipt },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/complaints", label: "Complaints", icon: MessageSquare },
  { href: "/admin/advertisements", label: "Advertisements", icon: Star },
  { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
  { href: "/admin/reports", label: "Reports", icon: Store },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({ adminName, children }: { adminName: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-cocoa-50">
      <aside className={cn("fixed inset-y-0 left-0 z-40 w-64 transform bg-cocoa-900 text-cream transition-transform lg:static lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex h-16 items-center gap-3 px-6">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-gold-500 font-display font-bold text-cocoa-900">M</span>
          <div>
            <p className="font-display text-sm font-bold">Manoj Store</p>
            <p className="text-[10px] uppercase tracking-widest text-gold-400">Vendor Dashboard</p>
          </div>
        </div>
        <nav className="space-y-0.5 px-3 pb-6">
          {NAV.map((n) => {
            const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition", active ? "bg-white/10 text-white" : "text-cocoa-300 hover:bg-white/5 hover:text-white")}
              >
                <n.icon className="h-4 w-4" /> {n.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-cocoa-100 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 text-cocoa-700 lg:hidden" onClick={() => setOpen((v) => !v)} aria-label="Menu">
            <LayoutDashboard className="h-5 w-5" />
          </button>
          <div className="flex-1" />
          <NotificationBell />
          <div className="flex items-center gap-3 border-l border-cocoa-100 pl-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-cocoa-900">{adminName}</p>
              <p className="text-xs text-cocoa-500">Administrator</p>
            </div>
            <form action="/auth/signout" method="post">
              <button className="rounded-lg p-2 text-cocoa-500 hover:bg-cocoa-50 hover:text-red-600" aria-label="Sign out"><LogOut className="h-4 w-4" /></button>
            </form>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

function NotificationBell() {
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [toast, setToast] = useState<Notification | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const soundRef = useRef(true);

  useEffect(() => {
    const saved = window.localStorage.getItem("mcs-admin-sound");
    if (saved === "off") {
      setSoundOn(false);
      soundRef.current = false;
    }
  }, []);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    (async () => {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("audience", "admin")
        .order("created_at", { ascending: false })
        .limit(50);
      if (!cancelled) setItems((data ?? []) as Notification[]);

      channel = supabase
        .channel("admin-notifications")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: "audience=eq.admin" },
          (payload) => {
            const n = payload.new as Notification;
            setItems((prev) => [n, ...prev].slice(0, 50));
            setToast(n);
            setTimeout(() => setToast((t) => (t?.id === n.id ? null : t)), 6000);
            if (soundRef.current && (n.type === "new_order" || n.type === "payment_success")) playBell(audioCtx);
          },
        )
        .subscribe();
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  function toggleSound() {
    const next = !soundRef.current;
    soundRef.current = next;
    setSoundOn(next);
    window.localStorage.setItem("mcs-admin-sound", next ? "on" : "off");
    if (next) playBell(audioCtx);
  }

  async function markRead(id: string) {
    setItems((p) => p.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    await createSupabaseBrowserClient().from("notifications").update({ is_read: true }).eq("id", id);
  }

  async function markAllRead() {
    setItems((p) => p.map((n) => ({ ...n, is_read: true })));
    await createSupabaseBrowserClient().from("notifications").update({ is_read: true }).eq("audience", "admin").eq("is_read", false);
  }

  async function remove(id: string) {
    setItems((p) => p.filter((n) => n.id !== id));
    await createSupabaseBrowserClient().from("notifications").delete().eq("id", id);
  }

  const unread = items.filter((n) => !n.is_read).length;

  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="relative rounded-lg p-2 text-cocoa-700 hover:bg-cocoa-50" aria-label="Notifications">
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 animate-pulse place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {toast && !open && (
        <div className="absolute right-0 top-12 w-72 animate-slide-up rounded-xl border border-gold-400 bg-white p-4 shadow-soft">
          <p className="text-sm font-bold text-cocoa-900">{toast.title}</p>
          <p className="mt-0.5 text-xs text-cocoa-600">{toast.message}</p>
        </div>
      )}

      {open && (
        <div className="absolute right-0 top-12 z-50 w-96 overflow-hidden rounded-2xl border border-cocoa-100 bg-white shadow-soft">
          <div className="flex items-center justify-between border-b border-cocoa-100 px-4 py-3">
            <p className="font-semibold text-cocoa-900">Notifications</p>
            <div className="flex items-center gap-3">
              <button onClick={toggleSound} className="text-cocoa-500 hover:text-cocoa-800" title="Toggle sound" aria-label="Toggle notification sound">
                {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              {unread > 0 && <button onClick={markAllRead} className="text-xs font-medium text-cocoa-600 hover:underline">Mark all read</button>}
            </div>
          </div>
          <ul className="max-h-96 divide-y divide-cocoa-100 overflow-y-auto">
            {items.length === 0 && <li className="p-6 text-center text-sm text-cocoa-500">No notifications</li>}
            {items.map((n) => (
              <li key={n.id} className={cn("flex gap-3 p-4", !n.is_read && "bg-gold-400/10")}>
                <div className="min-w-0 flex-1">
                  <Link href={n.link ?? "/admin"} onClick={() => { markRead(n.id); setOpen(false); }} className="block">
                    <p className="text-sm font-semibold text-cocoa-900">{n.title}</p>
                    <p className="text-xs text-cocoa-600">{n.message}</p>
                    <p className="mt-1 text-[11px] text-cocoa-400">{formatDate(n.created_at)}</p>
                  </Link>
                </div>
                <div className="flex flex-col gap-2">
                  {!n.is_read && (
                    <button onClick={() => markRead(n.id)} className="text-cocoa-500 hover:text-emerald-700" aria-label="Mark as read"><Check className="h-4 w-4" /></button>
                  )}
                  <button onClick={() => remove(n.id)} className="text-cocoa-400 hover:text-red-600" aria-label="Delete notification"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function playBell(ref: { current: AudioContext | null }) {
  try {
    if (!ref.current) ref.current = new AudioContext();
    const ctx = ref.current;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1046, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(784, ctx.currentTime + 0.6);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.95);
  } catch {
    /* audio may be blocked until the user interacts with the page */
  }
}
