import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { ProfileForm } from "@/components/store/ProfileForm";
import { CustomerNotifications } from "@/components/store/CustomerNotifications";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCategories, getStoreSettings } from "@/lib/data/catalog";

export const metadata = { title: "My Account" };
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/account");

  const [categories, settings] = await Promise.all([getCategories(), getStoreSettings()]);
  const { data: customer } = await supabase
    .from("customers")
    .select("full_name, mobile, address, city, pincode")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <>
      <Header storeName={settings?.store_name ?? "Manoj Confectionery Store"} categories={categories} user={{ email: user.email ?? null, name: customer?.full_name ?? null }} />
      <main className="container-x max-w-4xl py-10">
        <div className="flex items-center justify-between">
          <h1 className="section-title">My account</h1>
          <form action="/auth/signout" method="post">
            <button className="btn-secondary btn-sm"><LogOut className="h-4 w-4" /> Sign out</button>
          </form>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { href: "/orders", label: "My Orders" },
            { href: "/wishlist", label: "Wishlist" },
            { href: "/support", label: "Support" },
            { href: "/cart", label: "Cart" },
          ].map((l) => (
            <Link key={l.href} href={l.href} className="card px-4 py-3 text-center text-sm font-semibold text-cocoa-800 hover:border-gold-400">{l.label}</Link>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <ProfileForm
              profile={{
                full_name: customer?.full_name ?? user.user_metadata?.full_name ?? "",
                mobile: customer?.mobile ?? null,
                address: customer?.address ?? null,
                city: customer?.city ?? null,
                pincode: customer?.pincode ?? null,
              }}
              email={user.email ?? null}
            />
          </div>
          <div className="lg:col-span-2">
            <CustomerNotifications />
          </div>
        </div>
      </main>
      <Footer settings={settings} />
    </>
  );
}
