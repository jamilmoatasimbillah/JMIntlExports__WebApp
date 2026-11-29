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

import {
  orderDetailsAction,
  updateRefundAction,
} from "@/features/admin/order-actions";
import {
  refundUpdateSchema,
  type OrderDetails,
  type RefundUpdate,
} from "@/shared/types/order-details";
import { refundTransitions } from "@/shared/utils/refund-workflow";
import { displayUnits, toMinorUnits } from "@/shared/utils/admin-catalogue";
import { useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";

function defaults(details: OrderDetails): RefundUpdate {
  const remaining = Math.max(
    0,
    (details.paidTotal ?? 0) - (details.providerRefundedTotal ?? 0),
  );
  return {
    orderId: details.id,
    currency: details.currency,
    revision: details.refund.revision,
    requestId: crypto.randomUUID(),
    state: refundTransitions[details.refund.state][0] ?? "requested",
    requestedAmount: displayUnits(
      details.refund.requestedAmount ?? remaining,
      details.currency,
    ),
    recordedAmount: displayUnits(
      details.refund.recordedAmount,
      details.currency,
    ),
    reference: details.refund.reference ?? "",
    reason: "",
  };
}

export function useOrderDetails(id: string) {
  const [details, setDetails] = useState<OrderDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const lifecycle = useRef({ version: 0, active: true });
  const busy = useRef(false);
  const dirty = useRef(false);
  const form = useForm<RefundUpdate>({
    resolver: zodResolver(
      refundUpdateSchema.superRefine((values, context) => {
        for (const key of ["requestedAmount", "recordedAmount"] as const) {
          try {
            toMinorUnits(values[key], values.currency);
          } catch {
            context.addIssue({
              code: "custom",
              path: [key],
              message:
                "Enter a valid amount with this currency’s decimal precision.",
            });
          }
        }
      }),
    ),
  });
  const isDirty = form.formState.isDirty;
  useEffect(() => {
    dirty.current = isDirty;
  }, [isDirty]);
  useUnsavedChanges(isDirty);
  const load = useCallback(
    async (page = 1, discard = false) => {
      const version = ++lifecycle.current.version;
      setLoading(true);
      setError("");
      try {
        const result = await orderDetailsAction(id, page);
        if (!lifecycle.current.active || version !== lifecycle.current.version)
          return;
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setDetails(result.data);
        if (!dirty.current || discard) form.reset(defaults(result.data));
      } catch {
        if (lifecycle.current.active && version === lifecycle.current.version)
          setError(
            "Order details could not be loaded. Retry to confirm their current state.",
          );
      } finally {
        if (lifecycle.current.active && version === lifecycle.current.version)
          setLoading(false);
      }
    },
    [id, form],
  );
  useEffect(() => {
    const state = lifecycle.current;
    state.active = true;
    void Promise.resolve().then(() => (state.active ? load() : undefined));
    return () => {
      state.active = false;
      state.version++;
    };
  }, [load]);
  const submit = (event?: BaseSyntheticEvent) =>
    form.handleSubmit(async (values) => {
      if (busy.current) return;
      busy.current = true;
      setPending(true);
      setError("");
      setMessage("");
      try {
        const result = await updateRefundAction(values);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setDetails(result.data);
        form.reset(defaults(result.data));
        setMessage(
          "Refund follow-up recorded. No payment transfer or inventory change was performed.",
        );
      } catch {
        setError(
          "The update could not be confirmed. Keep these values and retry before starting a different update.",
        );
      } finally {
        busy.current = false;
        setPending(false);
      }
    })(event);
  return {
    details,
    loading,
    pending,
    error,
    message,
    form,
    submit,
    refresh: () => load(details?.timelinePage ?? 1),
    page: (page: number) => load(page),
    resetRefund: () => {
      if (
        details &&
        (!isDirty ||
          window.confirm(
            "Discard unsaved refund edits and load current progress?",
          ))
      )
        form.reset(defaults(details));
    },
    refundStale:
      !!details &&
      isDirty &&
      form.getValues("revision") !== details.refund.revision,
  };
}
