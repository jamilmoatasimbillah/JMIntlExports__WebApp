"use client";

import { EnvironmentInput } from "@/features/admin/components/EnvironmentInput";

import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";

import type { Category } from "@/shared/types/admin";
import { Button } from "@/shared/ui/atoms/Button";
import { Input } from "@/shared/ui/atoms/Input";
import {
  DataTable,
  TablePagination,
  type TableColumn,
} from "@/shared/ui/organisms/DataTable";
import { useCategoryLogic } from "@/features/admin/useLogic";
import { useListLocation } from "@/features/admin/table-useLogic";

export function Categories({ initial }: { initial: Category[] }) {
  const logic = useCategoryLogic(initial);
  const location = useListLocation();
  const searchForm = useForm({ defaultValues: { q: location.query.q } });
  const dialog = useRef<HTMLDialogElement>(null);
  const errors = logic.form.formState.errors;
  const filtered = logic.categories
    .filter((item) =>
      `${item.name} ${item.slug}`
        .toLowerCase()
        .includes(location.query.q.toLowerCase()),
    )
    .sort(
      (a, b) =>
        (a.name.localeCompare(b.name) || a.id.localeCompare(b.id)) *
        (location.query.sort === "desc" ? -1 : 1),
    );
  const page = Math.min(
    location.query.page,
    Math.max(1, Math.ceil(filtered.length / 25)),
  );
  const rows = filtered.slice((page - 1) * 25, page * 25);

  useEffect(() => {
    if (logic.saveCount) dialog.current?.close();
  }, [logic.saveCount]);
  useEffect(() => {
    searchForm.reset({ q: location.query.q });
  }, [location.query.q, searchForm]);
  useEffect(() => {
    if (page !== location.query.page) location.update({ page }, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, location.query.page]);
  function open(category?: Category) {
    logic.edit(category);
    dialog.current?.showModal();
  }
  function cancel() {
    if (
      logic.pending ||
      (logic.form.formState.isDirty &&
        !window.confirm("Discard unsaved category changes?"))
    )
      return;
    dialog.current?.close();
    logic.edit();
  }
  const columns: TableColumn<Category>[] = [
    {
      id: "name",
      label: (
        <button
          type="button"
          onClick={() =>
            location.update({
              sort: location.query.sort === "asc" ? "desc" : "asc",
              page: 1,
            })
          }
          className="min-h-6"
        >
          Name {location.query.sort === "asc" ? "↑" : "↓"}
        </button>
      ),
      sort: location.query.sort === "asc" ? "ascending" : "descending",
      render: (category) => (
        <span className="block min-w-36 font-medium">{category.name}</span>
      ),
    },
    {
      id: "slug",
      label: "Slug",
      render: (category) => (
        <span className="block max-w-80 break-words text-stone-500">
          {category.slug}
        </span>
      ),
    },
    {
      id: "count",
      label: "Assigned products",
      numeric: true,
      render: (category) => category.product_ids.length,
    },
    {
      id: "actions",
      label: "Actions",
      render: (category) => (
        <div className="flex gap-4">
          <button
            type="button"
            disabled={logic.pending}
            onClick={() => open(category)}
            className="min-h-6 text-[#244b3f] underline"
            aria-label={`Edit ${category.name}`}
          >
            Edit
          </button>
          <button
            type="button"
            disabled={logic.pending}
            onClick={() => logic.remove(category)}
            className="min-h-6 text-red-800 underline"
            aria-label={`Delete ${category.name}`}
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <main className="min-w-0">
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Categories</h1>
          <p className="mt-2 text-sm text-stone-500">
            Organize products in this storefront.
          </p>
        </div>
        <Button onClick={() => open()} className="rounded-lg">
          New category
        </Button>
      </div>
      <p className="mb-5 max-w-3xl text-xs leading-5 text-stone-500">
        Categories are managed locally and do not change Hostinger collections.
        Assigned products counts membership links, including products that may
        no longer be published.
      </p>
      <form
        onSubmit={searchForm.handleSubmit((values) =>
          location.update({ q: values.q, page: 1 }),
        )}
        className="mb-4 flex flex-wrap items-end gap-3"
      >
        <label className="min-w-44 flex-1 text-xs font-medium text-stone-600">
          Search name or slug
          <Input {...searchForm.register("q")} maxLength={200} />
        </label>
        <Button className="rounded-lg">Search</Button>
        <button
          type="button"
          onClick={() => location.update({ q: "", page: 1 })}
          className="min-h-12 px-2 text-sm underline"
        >
          Clear filters
        </button>
      </form>
      <DataTable
        label="Storefront categories"
        columns={columns}
        rows={rows}
        rowId={(row) => row.id}
        empty={
          <div>
            <p>
              {location.query.q
                ? "No categories match your search."
                : "No categories yet."}
            </p>
            <button
              type="button"
              onClick={() =>
                location.query.q ? location.update({ q: "", page: 1 }) : open()
              }
              className="mt-3 underline"
            >
              {location.query.q ? "Clear filters" : "Create a category"}
            </button>
          </div>
        }
        footer={
          <TablePagination
            page={page}
            pageSize={25}
            total={filtered.length}
            change={(next) => location.update({ page: next })}
          />
        }
      />
      <p
        role="status"
        aria-live="polite"
        className="mt-4 text-sm text-stone-600"
      >
        {logic.message}
      </p>
      <dialog
        ref={dialog}
        aria-labelledby="category-form-title"
        onCancel={(event) => {
          event.preventDefault();
          cancel();
        }}
        className="m-auto max-h-[90vh] w-[min(92vw,30rem)] overflow-y-auto rounded-xl border border-stone-200 bg-white p-6 backdrop:bg-black/30"
      >
        <form onSubmit={logic.submit} noValidate className="space-y-5">
          <h2 id="category-form-title" className="text-xl font-semibold">
            {logic.editing ? "Edit category" : "New category"}
          </h2>
          <fieldset disabled={logic.pending} className="space-y-5">
            <div>
              <label htmlFor="category-name" className="text-sm font-medium">
                Name
              </label>
              <EnvironmentInput
                id="category-name"
                aria-invalid={!!errors.name}
                aria-describedby={
                  errors.name ? "category-name-error" : undefined
                }
                {...logic.form.register("name")}
              />
              {errors.name && (
                <p
                  id="category-name-error"
                  role="alert"
                  className="mt-1 text-sm text-red-800"
                >
                  {errors.name.message}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="category-slug" className="text-sm font-medium">
                Slug
              </label>
              <Input
                id="category-slug"
                aria-invalid={!!errors.slug}
                aria-describedby={
                  errors.slug ? "category-slug-error" : undefined
                }
                placeholder="dried-fruit"
                {...logic.form.register("slug")}
              />
              {errors.slug && (
                <p
                  id="category-slug-error"
                  role="alert"
                  className="mt-1 text-sm text-red-800"
                >
                  {errors.slug.message}
                </p>
              )}
            </div>
            <div className="flex gap-4">
              <Button className="rounded-lg">
                {logic.pending ? "Saving…" : "Save category"}
              </Button>
              <button
                type="button"
                onClick={cancel}
                className="text-sm underline"
              >
                Cancel
              </button>
            </div>
          </fieldset>
          <p role="status" className="text-sm text-stone-600">
            {logic.message}
          </p>
        </form>
      </dialog>
    </main>
  );
}
