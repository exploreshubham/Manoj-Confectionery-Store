import { AdminProductFormPage } from "../product-form-page";

export const dynamic = "force-dynamic";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminProductFormPage id={id} />;
}
