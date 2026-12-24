import { redirect } from "next/navigation";
import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { getCategories, getStoreSettings } from "@/lib/data/catalog";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Checkout" };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [categories, settings] = await Promise.all([getCategories(), getStoreSettings()]);

  let customer = null;
  if (user) {
    const { data } = await supabase
      .from("customers")
      .select("full_name, mobile, address, city, pincode")
      .eq("id", user.id)
      .maybeSingle();
    customer = {
      name: data?.full_name ?? user.user_metadata?.full_name ?? "",
      email: user.email ?? null,
      mobile: data?.mobile ?? "",
      address: data?.address ?? "",
      city: data?.city ?? "",
      pincode: data?.pincode ?? "",
    };
  }

  return (
    <>
      <Header storeName={settings?.store_name ?? "Manoj Confectionery Store"} categories={categories} user={user ? { email: user.email ?? null, name: customer?.name ?? null } : null} />
      <main className="container-x py-10">
        <h1 className="section-title mb-6">Checkout</h1>
        <CheckoutForm
          customer={customer}
          loggedIn={!!user}
          upiId={settings?.upi_id ?? process.env.NEXT_PUBLIC_DEFAULT_UPI_ID ?? "shubhammaheshwari14@ybl"}
          storeName={settings?.store_name ?? "Manoj Confectionery Store"}
          pickupInstructions={settings?.pickup_instructions ?? ""}
        />
      </main>
      <Footer settings={settings} />
    </>
  );
}
