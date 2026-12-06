"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import type { AdminProduct } from "@/shared/types/admin";
import { Input } from "@/shared/ui/atoms/Input";
import { Button } from "@/shared/ui/atoms/Button";
import { DataTable, TablePagination } from "@/shared/ui/organisms/DataTable";
import {
  hostingerItemsAction,
  adoptHostingerProductAction,
} from "@/features/admin/catalogue-actions";

export function HostingerItems() {
  const router = useRouter();
  const form = useForm({ defaultValues: { q: "", currency: "INR" } });
  const [query, setQuery] = useState({ q: "", page: 1 });
  const [data, setData] = useState<{
    data: (AdminProduct & { anchorProductId?: string })[];
    meta: { total: number; per_page: number };
  }>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const result = await hostingerItemsAction(query);
      if (!active) return;
      if (result.ok) {
        setData(result.data);
        setError("");
      } else setError(result.error);
      setLoading(false);
    }
    void load().catch(() => {
      if (active) {
        setLoading(false);
        setError("Hostinger items could not load.");
      }
    });
    return () => {
      active = false;
    };
  }, [query, refresh]);
  async function adopt(id: string) {
    if (
      pending ||
      !window.confirm(
        "Adopt this tracked physical SKU into a new private local catalogue product? Existing Hostinger stock is not overwritten.",
      )
    )
      return;
    setPending(true);
    try {
      const result = await adoptHostingerProductAction(
        id,
        form.getValues("currency"),
      );
      if (result.ok) router.push(`/admin/products/${result.data.id}`);
      else setError(result.error);
    } catch {
      setError(
        "Adoption could not be confirmed. Review the local catalogue before trying again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="min-w-0">
      <h1 className="text-2xl font-semibold">Hostinger SKUs</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-500">
        These are external physical items used at checkout. They are separate
        from your local customer-facing catalogue. Adopt an existing single-SKU
        product, or create/link SKUs from a local product.
      </p>
      <form
        onSubmit={form.handleSubmit(({ q }) => setQuery({ q, page: 1 }))}
        className="my-5 flex flex-wrap items-end gap-3"
      >
        <label className="min-w-44 flex-1 text-xs">
          Search name or SKU
          <Input {...form.register("q")} maxLength={200} />
        </label>
        <label className="w-28 text-xs">
          Adopt currency
          <Input {...form.register("currency")} maxLength={3} />
        </label>
        <Button className="rounded-lg" disabled={loading}>
          Search
        </Button>
      </form>
      <DataTable
        label="External Hostinger items"
        rows={data?.data ?? []}
        rowId={(row) => row.id}
        loading={loading}
        error={error}
        retry={() => setRefresh((value) => value + 1)}
        empty="No external items match your search."
        columns={[
          {
            id: "name",
            label: "External product",
            render: (row) => (
              <div className="min-w-44">
                <p className="font-medium">{row.title}</p>
                {row.anchorProductId && (
                  <p className="text-xs text-stone-500">Product anchor</p>
                )}
                <p className="mt-1 break-all text-xs text-stone-400">
                  {row.id}
                </p>
              </div>
            ),
          },
          {
            id: "state",
            label: "Status / type",
            render: (row) => `${row.status} · ${row.type}`,
          },
          {
            id: "sku",
            label: "SKU",
            render: (row) =>
              (row.variants ?? []).map((variant) => (
                <div key={variant.id} className="min-w-40 text-xs">
                  <p>{variant.sku || "SKU not assigned"}</p>
                </div>
              )),
          },
          {
            id: "action",
            label: "Actions",
            render: (row) => row.anchorProductId ? (
              <Link
                href={`/admin/products/${row.anchorProductId}`}
                className="min-h-7 content-center text-xs text-[#244b3f] underline"
              >
                Manage catalogue product
              </Link>
            ) : (
              <div className="flex flex-wrap gap-3 text-xs">
                <button
                  type="button"
                  disabled={pending || row.type !== "physical"}
                  onClick={() => void adopt(row.id)}
                  className="min-h-7 text-[#244b3f] underline disabled:opacity-40"
                >
                  Adopt into catalogue
                </button>
                <Link
                  href={`/admin/products/${row.id}`}
                  className="min-h-7 content-center text-stone-500 underline"
                >
                  External details
                </Link>
              </div>
            ),
          },
        ]}
        footer={
          data && (
            <TablePagination
              page={query.page}
              pageSize={data.meta.per_page}
              total={data.meta.total}
              change={(page) => setQuery((value) => ({ ...value, page }))}
              disabled={loading}
            />
          )
        }
      />
    </main>
  );
}
