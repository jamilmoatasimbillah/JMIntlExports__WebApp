"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type BaseSyntheticEvent,
} from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import {
  paidOrdersAction,
  decidePaidOrderAction,
} from "@/features/admin/order-actions";
import type { ReviewOrder } from "@/shared/types/order-confirmation";

export function useOrders() {
  const [rows, setRows] = useState<ReviewOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState(false);
  const [selected, setSelected] = useState<{
    order: ReviewOrder;
    decision: "confirmed" | "rejected";
  } | null>(null);
  const busy = useRef(false);
  const request = useRef({ version: 0 });
  const form = useForm({
    resolver: zodResolver(
      z.object({
        reason: z.string().trim().min(1, "Enter a decision reason.").max(500),
      }),
    ),
    defaultValues: { reason: "" },
  });
  const load = useCallback(async () => {
    const version = ++request.current.version;
    setLoading(true);
    setError("");
    try {
      const result = await paidOrdersAction();
      if (version !== request.current.version) return;
      if (result.ok) setRows(result.data);
      else setError(result.error);
    } catch {
      if (version === request.current.version)
        setError(
          "Orders could not be loaded. Retry to confirm their current state.",
        );
    } finally {
      if (version === request.current.version) setLoading(false);
    }
  }, []);
  useEffect(() => {
    const lifecycle = request.current;
    let active = true;
    void Promise.resolve().then(() => (active ? load() : undefined));
    return () => {
      active = false;
      lifecycle.version++;
    };
  }, [load]);
  const filtered = rows.filter(
    (row) =>
      (!status || row.decision === status) &&
      `${row.id} ${row.items.map((item) => `${item.product} ${item.label} ${item.sku}`).join(" ")}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const currentPage = Math.min(
    page,
    Math.max(1, Math.ceil(filtered.length / 20)),
  );
  const submit = (event?: BaseSyntheticEvent) =>
    form.handleSubmit(async ({ reason }) => {
      if (!selected || busy.current) return;
      busy.current = true;
      setPending(true);
      setError("");
      setMessage("");
      try {
        const result = await decidePaidOrderAction({
          id: selected.order.id,
          revision: selected.order.revision,
          decision: selected.decision,
          reason,
        });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setSelected(null);
        form.reset({ reason: "" });
        setMessage(
          result.data.decision === "confirmed"
            ? "Order confirmed and local stock allocated. Fulfillment remains in Hostinger."
            : "Order rejected locally. Open its details to track refund follow-up; process the refund externally.",
        );
        await load();
      } catch {
        setError(
          "The decision could not be confirmed. Reload before retrying.",
        );
      } finally {
        busy.current = false;
        setPending(false);
      }
    })(event);
  return {
    rows: filtered.slice((currentPage - 1) * 20, currentPage * 20),
    total: filtered.length,
    page: currentPage,
    setPage,
    loading,
    error,
    message,
    load,
    query,
    setQuery: (value: string) => {
      setQuery(value);
      setPage(1);
    },
    status,
    setStatus: (value: string) => {
      setStatus(value);
      setPage(1);
    },
    pending,
    selected,
    select: (order: ReviewOrder, decision: "confirmed" | "rejected") => {
      form.reset({ reason: "" });
      setSelected({ order, decision });
    },
    close: () => {
      if (!pending) setSelected(null);
    },
    form,
    submit,
  };
}
