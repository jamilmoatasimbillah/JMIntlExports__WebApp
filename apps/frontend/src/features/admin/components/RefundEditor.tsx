"use client";

import { useEffect, useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { OrderDetails, RefundUpdate } from "@/shared/types/order-details";
import {
  refundLabels,
  refundTransitions,
} from "@/shared/utils/refund-workflow";
import { refundPresentation } from "@/shared/utils/refund-presentation";
import { displayUnits } from "@/shared/utils/admin-catalogue";
import { Button } from "@/shared/ui/atoms/Button";
import { Input, inputClass } from "@/shared/ui/atoms/Input";
import { RefundSummary } from "@/features/admin/components/RefundSummary";

export function RefundEditor({
  details,
  form,
  open,
  pending,
  loading,
  stale,
  refreshFailed,
  error,
  close,
  submit,
  reload,
  afterClose,
}: {
  details: OrderDetails;
  form: UseFormReturn<RefundUpdate>;
  open: boolean;
  pending: boolean;
  loading: boolean;
  stale: boolean;
  refreshFailed: boolean;
  error: string;
  close: () => void;
  submit: (event: React.FormEvent<HTMLFormElement>) => void;
  reload: () => void;
  afterClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [changeTarget, setChangeTarget] = useState(false);
  const next = form.watch("state");
  const recording = next === "partially_refunded" || next === "refunded";
  const starting = ["not_requested", "cancelled", "refunded"].includes(
    details.refund.state,
  );
  const blocked =
    pending || loading || refreshFailed || !refundPresentation(details).canEdit;
  const stateField = form.register("state");
  const errors = form.formState.errors;

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="refund-editor-title"
      aria-describedby="refund-editor-note"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClose={() => {
        setChangeTarget(false);
        afterClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-dvh w-full max-w-none overflow-y-auto border-0 bg-white p-0 text-stone-900 backdrop:bg-black/40 sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:max-w-xl sm:rounded-xl sm:border sm:border-stone-200"
    >
      <div className="border-b border-stone-200 px-5 py-4 sm:px-6">
        <p className="text-xs text-stone-600">
          Order {details.displayId ? `#${details.displayId}` : details.id}
        </p>
        <h2 id="refund-editor-title" className="mt-1 text-lg font-semibold">
          Update refund progress
        </h2>
        <p id="refund-editor-note" className="mt-2 text-sm text-stone-600">
          Records external refund progress; does not send money.
        </p>
      </div>

      <form onSubmit={submit} noValidate className="space-y-5 p-5 sm:p-6">
        <RefundSummary details={details} />
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
          >
            {error}
          </p>
        )}
        {(refreshFailed || details.refreshError) && (
          <p role="alert" className="text-sm text-amber-950">
            Refresh payment details before recording progress.
          </p>
        )}
        {stale && (
          <p role="alert" className="text-sm text-amber-950">
            Progress changed while you were editing. Your values were kept.
            Reload latest before submitting.
          </p>
        )}

        <fieldset disabled={blocked} className="space-y-4">
          <label
            htmlFor="refund-next-state"
            className="block text-sm text-stone-700"
          >
            Next refund step
            <select
              id="refund-next-state"
              className={inputClass}
              {...stateField}
              onChange={(event) => {
                void stateField.onChange(event);
                if (
                  !["partially_refunded", "refunded"].includes(
                    event.target.value,
                  )
                ) {
                  form.setValue(
                    "recordedAmount",
                    displayUnits(
                      details.refund.recordedAmount,
                      details.currency,
                    ),
                    { shouldValidate: true },
                  );
                }
              }}
              aria-invalid={!!errors.state}
              aria-describedby={errors.state ? "refund-state-error" : undefined}
            >
              {refundTransitions[details.refund.state].map((state) => (
                <option key={state} value={state}>
                  {refundLabels[state]}
                </option>
              ))}
            </select>
          </label>
          {errors.state && (
            <p
              id="refund-state-error"
              role="alert"
              className="text-xs text-red-800"
            >
              {errors.state.message}
            </p>
          )}

          {!starting && (
            <label className="flex min-h-10 items-center gap-2 text-sm text-stone-700">
              <input
                type="checkbox"
                checked={changeTarget}
                onChange={(event) => {
                  setChangeTarget(event.target.checked);
                  if (
                    !event.target.checked &&
                    details.refund.requestedAmount !== null
                  ) {
                    form.setValue(
                      "requestedAmount",
                      displayUnits(
                        details.refund.requestedAmount,
                        details.currency,
                      ),
                      { shouldValidate: true, shouldDirty: true },
                    );
                  }
                }}
              />
              Change requested target
            </label>
          )}
          <label className="block text-sm text-stone-700">
            Requested total · {details.currency}
            <Input
              {...form.register("requestedAmount")}
              readOnly={!starting && !changeTarget}
              inputMode="decimal"
              aria-invalid={!!errors.requestedAmount}
              aria-describedby={
                errors.requestedAmount ? "refund-target-error" : undefined
              }
            />
          </label>
          {errors.requestedAmount && (
            <p
              id="refund-target-error"
              role="alert"
              className="text-xs text-red-800"
            >
              {errors.requestedAmount.message}
            </p>
          )}

          {recording && (
            <>
              <label className="block text-sm text-stone-700">
                Cumulative recorded refund · {details.currency}
                <Input
                  {...form.register("recordedAmount")}
                  inputMode="decimal"
                  aria-invalid={!!errors.recordedAmount}
                  aria-describedby="refund-recorded-help refund-recorded-error"
                />
              </label>
              <p
                id="refund-recorded-help"
                className="text-xs leading-5 text-stone-600"
              >
                Enter the total refunded externally for this follow-up,
                including earlier recorded refunds.
              </p>
              <p
                id="refund-recorded-error"
                role={errors.recordedAmount ? "alert" : undefined}
                className="text-xs text-red-800"
              >
                {errors.recordedAmount?.message}
              </p>
              <label className="block text-sm text-stone-700">
                External refund reference / evidence
                <Input
                  {...form.register("reference")}
                  maxLength={200}
                  aria-invalid={!!errors.reference}
                  aria-describedby={
                    errors.reference ? "refund-reference-error" : undefined
                  }
                />
              </label>
              {errors.reference && (
                <p
                  id="refund-reference-error"
                  role="alert"
                  className="text-xs text-red-800"
                >
                  {errors.reference.message}
                </p>
              )}
            </>
          )}
          <label className="block text-sm text-stone-700">
            Reason for this update
            <textarea
              {...form.register("reason")}
              rows={3}
              maxLength={1000}
              className={`${inputClass} resize-y`}
              aria-invalid={!!errors.reason}
              aria-describedby={
                errors.reason ? "refund-reason-error" : undefined
              }
            />
          </label>
          {errors.reason && (
            <p
              id="refund-reason-error"
              role="alert"
              className="text-xs text-red-800"
            >
              {errors.reason.message}
            </p>
          )}
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4">
          <button
            type="button"
            disabled={pending || loading}
            onClick={reload}
            className="min-h-10 text-xs underline"
          >
            Reload latest
          </button>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={close}
              className="min-h-10 px-2 text-sm underline"
            >
              Cancel
            </button>
            <Button
              disabled={blocked || stale}
              className="rounded-lg px-4 py-2 text-xs"
            >
              {pending ? "Recording…" : "Record update"}
            </Button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
