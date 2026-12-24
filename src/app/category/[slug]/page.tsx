import { ProductsView } from "@/components/store/ProductsView";

export const dynamic = "force-dynamic";

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ search?: string; sort?: string; featured?: string }>;
}) {
  const { slug } = await params;
  return <ProductsView searchParams={searchParams} categorySlug={slug} />;
}
