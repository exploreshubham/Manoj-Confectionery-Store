import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { CartView } from "@/components/cart/CartView";
import { getCategories, getStoreSettings } from "@/lib/data/catalog";
import { getCurrentCustomer } from "@/lib/auth/session";

export const metadata = { title: "Your Cart" };

export default async function CartPage() {
  const [categories, settings, user] = await Promise.all([getCategories(), getStoreSettings(), getCurrentCustomer()]);
  const storeName = settings?.store_name ?? "Manoj Confectionery Store";
  return (
    <>
      <Header storeName={storeName} categories={categories} user={user} />
      <main className="container-x py-10">
        <CartView storeName={storeName} minOrder={Number(settings?.min_order_amount ?? 0)} />
      </main>
      <Footer settings={settings} />
    </>
  );
}
