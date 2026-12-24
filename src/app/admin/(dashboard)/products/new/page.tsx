import { ProductsView } from "@/components/store/ProductsView";

export const metadata = { title: "All Products" };
export const dynamic = "force-dynamic";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; sort?: string; featured?: string }>;
}) {
  return <ProductsView searchParams={searchParams} />;
}
