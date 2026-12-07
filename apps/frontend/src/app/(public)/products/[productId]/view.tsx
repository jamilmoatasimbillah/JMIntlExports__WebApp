import Link from "next/link";
import { notFound } from "next/navigation";

import { localStorefrontProduct } from "@/shared/database/catalogue-storefront";
import { StoreLayout } from "@/features/catalog/components/StoreLayout";
import { ProductDetails } from "@/features/product-details/ProductDetails";

export async function ProductDetailsView({
  params,
  searchParams,
}: {
  params: Promise<{ productId: string }>;
  searchParams: Promise<{ page?: string; category?: string }>;
}) {
  const { productId } = await params;
  const product = await localStorefrontProduct(productId);
  if (!product) notFound();
  const context = await searchParams;
  const query = new URLSearchParams();
  if (typeof context.page === "string" && /^\d{1,5}$/.test(context.page))
    query.set("page", context.page);
  if (typeof context.category === "string")
    query.set("category", context.category.slice(0, 100));

  return (
    <StoreLayout>
      <div className="mx-auto max-w-6xl px-6 py-10 sm:px-12">
        <Link
          href={`/products?${query}#products`}
          className="text-sm text-stone-600 underline underline-offset-4"
        >
          ← Back to collection
        </Link>
        <ProductDetails product={product} />
      </div>
    </StoreLayout>
  );
}
