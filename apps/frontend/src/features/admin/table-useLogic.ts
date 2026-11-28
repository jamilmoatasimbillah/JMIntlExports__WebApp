"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";

import { productsAction, draftsAction } from "@/features/admin/actions";
import { readListQuery } from "@/shared/utils/admin-table";
import type { AdminProduct } from "@/shared/types/admin";
import type { DraftSummary } from "@/shared/database/drafts";

export function useListLocation() {
  const search = useSearchParams();
  const pathname = usePathname();
  const query = useMemo(() => readListQuery(search), [search]);
  const href = `${pathname}?${search}`;

  function update(values: Record<string, string | number>, replace = false) {
    const next = { ...query, ...values };
    const params = new URLSearchParams();
    if (next.q) params.set("q", next.q);
    params.set("page", String(next.page));
    if (pathname === "/admin/products") {
      params.set("view", next.view);
      if (next.view === "drafts") params.set("draftState", next.draftState);
      else if (next.status) params.set("status", next.status);
    } else params.set("sort", next.sort);
    if (replace) window.history.replaceState(null, "", `${pathname}?${params}`);
    else window.history.pushState(null, "", `${pathname}?${params}`);
  }

  return { query, href, update };
}

type ListResult<T> = {
  data: T[];
  meta: { total: number; per_page: number; current_page: number };
};

export function useProductsTableLogic() {
  const location = useListLocation();
  const { query } = location;
  const form = useForm({
    defaultValues: {
      q: query.q,
      status: query.status,
      draftState: query.draftState,
    },
  });
  const [catalogue, setCatalogue] = useState<ListResult<AdminProduct>>();
  const [drafts, setDrafts] = useState<ListResult<DraftSummary>>();
  const [loadedView, setLoadedView] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    form.reset({
      q: query.q,
      status: query.status,
      draftState: query.draftState,
    });
  }, [query, form]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        if (query.view === "catalogue") {
          const result = await productsAction({
            page: query.page,
            q: query.q,
            status: query.status,
          });
          if (!active) return;
          if (!result.ok) setError(result.error);
          else {
            const last = Math.max(
              1,
              Math.ceil(result.data.meta.total / result.data.meta.per_page),
            );
            if (query.page > last) {
              location.update({ page: last }, true);
              return;
            }
            setCatalogue(result.data);
          }
        } else {
          const result = await draftsAction({
            page: query.page,
            q: query.q,
            state: query.draftState,
          });
          if (!active) return;
          if (!result.ok) setError(result.error);
          else {
            setDrafts(result.data);
            if (result.data.meta.current_page !== query.page)
              location.update({ page: result.data.meta.current_page }, true);
          }
        }
      } catch {
        if (active) setError("Records could not be loaded. Please retry.");
      } finally {
        if (active) {
          setLoading(false);
          setLoadedView(query.view);
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
    // URL fields are the complete query dependencies; update only writes browser history.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, refresh]);

  return {
    ...location,
    form,
    catalogue,
    drafts,
    error,
    loading: loading || loadedView !== query.view,
    retry: () => setRefresh((value) => value + 1),
    submit: form.handleSubmit((values) =>
      location.update({ ...values, page: 1 }),
    ),
    clear: () =>
      location.update({ q: "", status: "", draftState: "all", page: 1 }),
    switchView: (view: string) =>
      location.update({ view, q: "", status: "", draftState: "all", page: 1 }),
  };
}
