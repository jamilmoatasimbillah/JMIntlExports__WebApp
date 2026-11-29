"use client";

import Link from "next/link";

import { Button } from "@/shared/ui/atoms/Button";
import { Input, inputClass } from "@/shared/ui/atoms/Input";
import {
  DataTable,
  TablePagination,
  type TableColumn,
} from "@/shared/ui/organisms/DataTable";
import type { AdminProduct } from "@/shared/types/admin";
import type { DraftSummary } from "@/shared/database/drafts";
import { productPrices, productStock } from "@/shared/utils/admin-table";
import { safeImageUrl } from "@/shared/utils/storefront";
import { useProductsTableLogic } from "@/features/admin/table-useLogic";

export function Products() {
  const logic = useProductsTableLogic();
  const draftView = logic.query.view === "drafts";
  const returnTo = encodeURIComponent(logic.href);
  const data = draftView ? logic.drafts : logic.catalogue;
  const catalogueColumns: TableColumn<AdminProduct>[] = [
    {
      id: "product",
      label: "Product",
      render: (product) => (
        <div className="flex min-w-52 items-start gap-3">
          {safeImageUrl(product.thumbnail ?? null) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={safeImageUrl(product.thumbnail ?? null)}
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded object-cover"
            />
          )}
          <div>
            <Link
              className="font-semibold text-[#244b3f] underline-offset-4 hover:underline"
              href={`/admin/products/${product.id}?returnTo=${returnTo}`}
            >
              {product.title}
            </Link>
            <p className="mt-1 max-w-64 break-all text-xs text-stone-400">
              {product.id}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "status",
      label: "Status",
      render: (product) => (
        <span className="whitespace-nowrap capitalize">{product.status}</span>
      ),
    },
    {
      id: "type",
      label: "Type",
      render: (product) => <span className="capitalize">{product.type}</span>,
    },
    {
      id: "variants",
      label: "Variants",
      numeric: true,
      render: (product) => product.variants?.length ?? "Unknown",
    },
    {
      id: "price",
      label: "Price",
      numeric: true,
      render: (product) =>
        productPrices(product)
          .map((value) => (
            <p key={value} className="whitespace-nowrap">
              {value}
            </p>
          ))
          .concat(
            productPrices(product).length
              ? []
              : [<span key="missing">Unavailable</span>],
          ),
    },
    {
      id: "stock",
      label: "Local stock",
      render: (product) =>
        productStock(product).map((value) => (
          <p key={value} className="whitespace-nowrap text-xs leading-5">
            {value}
          </p>
        )),
    },
    {
      id: "action",
      label: "Action",
      render: (product) => (
        <Link
          href={`/admin/products/${product.id}?returnTo=${returnTo}`}
          className="inline-flex min-h-6 items-center text-[#244b3f] underline"
          aria-label={`Manage ${product.title}`}
        >
          Manage
        </Link>
      ),
    },
  ];
  const draftColumns: TableColumn<DraftSummary>[] = [
    {
      id: "name",
      label: "Product",
      render: (draft) => (
        <div className="min-w-48">
          <Link
            className="font-semibold text-[#244b3f]"
            href={`/admin/drafts/${draft.id}?returnTo=${returnTo}`}
          >
            {draft.name}
          </Link>
          <p className="mt-1 break-all text-xs text-stone-400">{draft.id}</p>
        </div>
      ),
    },
    {
      id: "state",
      label: "Publication state",
      render: (draft) => (
        <span className="whitespace-nowrap">
          {draft.state === "private"
            ? "Private draft"
            : draft.state === "live"
              ? "Live · picture follow-up"
              : "Publication needs review"}
        </span>
      ),
    },
    {
      id: "price",
      label: "Initial price",
      numeric: true,
      render: (draft) => (
        <span className="whitespace-nowrap">
          {draft.currency.toUpperCase()} {draft.price}
        </span>
      ),
    },
    {
      id: "pictures",
      label: "Pictures",
      numeric: true,
      render: (draft) => `${draft.pictures} saved · ${draft.attached} attached`,
    },
    {
      id: "action",
      label: "Action",
      render: (draft) => (
        <Link
          href={`/admin/drafts/${draft.id}?returnTo=${returnTo}`}
          className="whitespace-nowrap text-[#244b3f] underline"
        >
          {draft.state === "private" ? "Edit draft" : "Review publication"}
        </Link>
      ),
    },
  ];
  const footer = data && (
    <TablePagination
      page={logic.query.page}
      pageSize={data.meta.per_page}
      total={data.meta.total}
      change={(page) => logic.update({ page })}
      disabled={logic.loading}
    />
  );
  const empty = (
    <div className="space-y-2">
      <p>
        {logic.query.q || logic.query.status || logic.query.draftState !== "all"
          ? "No matching records."
          : draftView
            ? "No private drafts or publication follow-up."
            : "No catalogue products yet."}
      </p>
      <button type="button" onClick={logic.clear} className="underline">
        Clear filters
      </button>
      <Link
        className="ml-4 text-[#244b3f] underline"
        href="/admin/products/new"
      >
        Create a product draft
      </Link>
    </div>
  );

  return (
    <main className="min-w-0">
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
          <p className="mt-2 text-sm text-stone-500">
            Manage independent catalogue products and their packaged SKU
            inventory.
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="rounded-lg bg-[#244b3f] px-4 py-3 text-sm font-semibold text-white"
        >
          New catalogue product
        </Link>
      </div>
      <div
        role="group"
        aria-label="Product views"
        className="mb-5 flex flex-wrap gap-2 border-b border-stone-200 pb-3 text-sm"
      >
        {[
          { view: "catalogue", label: "Catalogue" },
          { view: "drafts", label: "Legacy publication follow-up" },
        ].map((item) => (
          <button
            key={item.view}
            type="button"
            aria-pressed={logic.query.view === item.view}
            onClick={() => logic.switchView(item.view)}
            className="rounded-lg px-4 py-2 font-medium text-stone-500 aria-pressed:bg-[#e7eee9] aria-pressed:text-[#244b3f]"
          >
            {item.label}
          </button>
        ))}
      </div>
      <form
        onSubmit={logic.submit}
        className="mb-4 flex flex-wrap items-end gap-3"
      >
        <label className="min-w-44 flex-1 text-xs font-medium text-stone-600">
          {draftView ? "Search draft name" : "Search name or SKU"}
          <Input maxLength={200} {...logic.form.register("q")} />
        </label>
        {draftView ? (
          <label className="text-xs font-medium text-stone-600">
            Publication state
            <select
              className={inputClass}
              {...logic.form.register("draftState")}
            >
              <option value="all">All states</option>
              <option value="private">Private drafts</option>
              <option value="review">Publication needs review</option>
              <option value="live">Live picture follow-up</option>
            </select>
          </label>
        ) : (
          <label className="text-xs font-medium text-stone-600">
            Status
            <select className={inputClass} {...logic.form.register("status")}>
              <option value="">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Local draft</option>
              <option value="archived">Archived</option>
            </select>
          </label>
        )}
        <Button className="rounded-lg" disabled={logic.loading}>
          Search
        </Button>
        <button
          type="button"
          onClick={logic.clear}
          className="min-h-12 px-2 text-sm underline"
        >
          Clear filters
        </button>
      </form>
      <p className="mb-4 text-xs leading-5 text-stone-500">
        {draftView
          ? "These are earlier Hostinger-publication drafts retained for recovery. New products are created in the independent local catalogue."
          : "Products, variant prices and stock balances come from PostgreSQL. Open a product to manage its SKU mappings and Hostinger synchronization."}
      </p>
      {draftView ? (
        <DataTable
          label="Drafts and publication follow-up"
          columns={draftColumns}
          rows={logic.drafts?.data ?? []}
          rowId={(row) => row.id}
          loading={logic.loading}
          error={logic.error}
          retry={logic.retry}
          empty={empty}
          footer={footer}
        />
      ) : (
        <DataTable
          label="Product catalogue"
          columns={catalogueColumns}
          rows={logic.catalogue?.data ?? []}
          rowId={(row) => row.id}
          loading={logic.loading}
          error={logic.error}
          retry={logic.retry}
          empty={empty}
          footer={footer}
        />
      )}
    </main>
  );
}
