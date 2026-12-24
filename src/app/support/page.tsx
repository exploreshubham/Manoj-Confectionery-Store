import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { SupportForm } from "@/components/store/SupportForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCategories, getStoreSettings } from "@/lib/data/catalog";
import { COMPLAINT_STATUS_COLORS, COMPLAINT_STATUS_LABELS, COMPLAINT_CATEGORIES } from "@/lib/constants";
import { cn, formatDate } from "@/lib/utils";
import type { Complaint, ComplaintStatus } from "@/types";

export const metadata = { title: "Support & Complaints" };
export const dynamic = "force-dynamic";

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [categories, settings] = await Promise.all([getCategories(), getStoreSettings()]);

  let defaults = { name: "", mobile: "" };
  let complaints: Complaint[] = [];
  if (user) {
    const [{ data: customer }, { data: list }] = await Promise.all([
      supabase.from("customers").select("full_name, mobile").eq("id", user.id).maybeSingle(),
      supabase
        .from("complaints")
        .select("*, complaint_replies(*)")
        .order("created_at", { ascending: false })
        .limit(30),
    ]);
    defaults = { name: customer?.full_name ?? "", mobile: customer?.mobile ?? "" };
    complaints = (list ?? []) as unknown as Complaint[];
  }

  return (
    <>
      <Header storeName={settings?.store_name ?? "Manoj Confectionery Store"} categories={categories} user={user ? { email: user.email ?? null, name: defaults.name || null } : null} />
      <main className="container-x max-w-5xl py-10">
        <h1 className="section-title">Help &amp; support</h1>
        <p className="mt-1 text-sm text-cocoa-500">Raise a complaint, ask about a product, report a payment issue or share feedback.</p>

        <div className="mt-8 grid gap-8 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <SupportForm loggedIn={!!user} defaults={defaults} orderId={order} />
          </div>

          <aside className="lg:col-span-2">
            <h2 className="font-semibold text-cocoa-900">Your tickets</h2>
            {!user && <p className="mt-2 text-sm text-cocoa-500">Log in to view your tickets and replies.</p>}
            {user && complaints.length === 0 && <p className="mt-2 text-sm text-cocoa-500">No tickets yet.</p>}
            <ul className="mt-3 space-y-3">
              {complaints.map((c) => (
                <li key={c.id} className="card p-4 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-cocoa-700">{c.ticket_number}</span>
                    <span className={cn("badge", COMPLAINT_STATUS_COLORS[c.status as ComplaintStatus])}>{COMPLAINT_STATUS_LABELS[c.status as ComplaintStatus]}</span>
                  </div>
                  <p className="mt-2 font-semibold text-cocoa-900">{c.subject}</p>
                  <p className="text-xs text-cocoa-500">{COMPLAINT_CATEGORIES.find((x) => x.value === c.category)?.label ?? c.category} · {formatDate(c.created_at, false)}</p>
                  {c.admin_reply && (
                    <div className="mt-2 rounded-lg bg-cocoa-50 p-2.5 text-xs">
                      <p className="font-semibold text-cocoa-700">Store reply</p>
                      <p className="mt-0.5 text-cocoa-700">{c.admin_reply}</p>
                    </div>
                  )}
                  {c.complaint_replies && c.complaint_replies.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {c.complaint_replies.map((r) => (
                        <li key={r.id} className={`rounded-lg p-2 text-xs ${r.author_type === "admin" ? "bg-gold-400/10" : "bg-cocoa-50"}`}>
                          <span className="font-semibold">{r.author_type === "admin" ? "Store" : "You"}:</span> {r.message}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </main>
      <Footer settings={settings} />
    </>
  );
}
