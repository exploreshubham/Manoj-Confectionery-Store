import { ProductsView } from "@/components/store/ProductsView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Offers & Deals" };

export default async function OffersPage() {
  return <ProductsView searchParams={Promise.resolve({ sort: "price_asc" })} />;
}
