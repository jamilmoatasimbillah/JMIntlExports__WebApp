import { randomUUID } from "node:crypto";
import Link from "next/link";
import { redirect } from "next/navigation";

import { listDrafts } from "@/shared/database/drafts";
import { DraftEditor } from "@/features/admin/components/DraftEditor";
import { currentAdmin, requireAdminPage } from "@/shared/auth/session";
import { StorefrontApi } from "@/shared/api/storefront.api";
import { AdminShell } from "@/features/admin/components/AdminShell";
import { Login } from "@/features/admin/components/Login";
import { Categories } from "@/features/admin/components/Categories";
import { Products } from "@/features/admin/components/Products";
import { CreateProduct } from "@/features/admin/components/CreateProduct";
import { ProductEditor } from "@/features/admin/components/ProductEditor";
import {
  categoriesAction,
  productAction,
  draftAction,
} from "@/features/admin/actions";

export async function LoginView() {
  if (await currentAdmin()) redirect("/admin/products");

  return <Login />;
}

export async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage();

  return <AdminShell email={admin.email}>{children}</AdminShell>;
}

export async function ProductsView() {
  await requireAdminPage();

  const drafts = await listDrafts();

  return <Products drafts={drafts} />;
}

export async function CategoriesView() {
  await requireAdminPage();
  const result = await categoriesAction();

  if (!result.ok) return <LoadError message={result.error} />;

  return <Categories initial={result.data} />;
}

export async function CreateProductView() {
  await requireAdminPage();

  let currency = "";

  try {
    const metadata = await new StorefrontApi(
      process.env.HOSTINGER_SALES_CHANNEL_ID ?? "",
    ).getCatalog(1);

    currency = metadata.currencyCode;
  } catch {
    currency = "";
  }

  return currency ? (
    <CreateProduct requestId={randomUUID()} currency={currency} />
  ) : (
    <LoadError message="Store currency could not be loaded. Please try again later." />
  );
}

export async function ProductView({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  const [product, categories] = await Promise.all([
    productAction(id),
    categoriesAction(),
  ]);

  if (!product.ok) return <LoadError message={product.error} />;

  return (
    <ProductEditor
      initial={product.data}
      categories={categories.ok ? categories.data : []}
      categoryError={!categories.ok}
    />
  );
}

export async function DraftView({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  const result = await draftAction(id);
  return result.ok ? (
    <DraftEditor initial={result.data} />
  ) : (
    <LoadError message={result.error} />
  );
}

function LoadError({ message }: { message: string }) {
  return (
    <main className="rounded-2xl border border-stone-200 bg-white p-8">
      <h1 className="font-serif text-3xl">Unable to load this page</h1>
      <p role="alert" className="mt-4 text-sm">
        {message}
      </p>
      <Link href="/admin/products" className="mt-5 inline-block underline">
        Return to products
      </Link>
    </main>
  );
}
