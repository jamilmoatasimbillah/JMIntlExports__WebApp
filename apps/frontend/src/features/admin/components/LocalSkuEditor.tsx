"use client";

import { baseTestSku, environmentSku } from "@/shared/utils/app-environment";
import { useAppEnvironment } from "@/shared/context/AppEnvironmentContext";

import { EnvironmentInput } from "@/features/admin/components/EnvironmentInput";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import {
  skuInputSchema,
  type CatalogueVariant,
  type InventoryMovement,
} from "@/shared/types/catalogue";
import { displayUnits, toMinorUnits } from "@/shared/utils/admin-catalogue";
import { Input } from "@/shared/ui/atoms/Input";
import { Button } from "@/shared/ui/atoms/Button";
import { DataTable } from "@/shared/ui/organisms/DataTable";
import { localMovementsAction } from "@/features/admin/catalogue-actions";
import { useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";
import { VariantHostingerStatus } from "@/features/admin/components/VariantHostingerStatus";
import type { useLocalCatalogue } from "@/features/admin/catalogue-useLogic";

type Logic = ReturnType<typeof useLocalCatalogue>;
export function LocalSkuEditor({
  variant,
  currency,
  logic,
  close,
}: {
  variant: CatalogueVariant | null;
  currency: string;
  logic: Logic;
  close: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState("details");
  const [id] = useState(() => variant?.id ?? crypto.randomUUID());
  const [requestId] = useState(() => crypto.randomUUID());
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [historyError, setHistoryError] = useState("");
  const environment = useAppEnvironment();
  const details = useForm({
    resolver: zodResolver(
      skuInputSchema.superRefine((value, context) => {
        try {
          environmentSku(value.sku, environment === "test");
        } catch {
          context.addIssue({
            code: "custom",
            path: ["sku"],
            message: "SKU must fit 30 characters including TEST- in test mode.",
          });
        }
        try {
          if (toMinorUnits(value.price, currency) <= 0) throw new Error();
        } catch {
          context.addIssue({
            code: "custom",
            path: ["price"],
            message: "Enter a positive price with this currency's precision.",
          });
        }
      }),
    ),
    defaultValues: {
      sku: variant?.is_test ? baseTestSku(variant.sku) : variant?.sku ?? "",
      label: variant?.label ?? "",
      price: variant ? displayUnits(variant.price_minor, currency) : "",
      active: variant?.active ?? true,
    },
  });
  const stock = useForm({
    resolver: zodResolver(
      z.object({
        delta: z
          .string()
          .regex(/^-?\d+$/)
          .refine(
            (value) =>
              Number(value) !== 0 && Math.abs(Number(value)) <= 2147483647,
          ),
        reason: z.string().trim().min(1).max(500),
      }),
    ),
    defaultValues: { delta: "", reason: "" },
  });
  const mapping = useForm({
    resolver: zodResolver(
      z.object({
        productId: z.string().min(1).max(128),
      }),
    ),
    defaultValues: { productId: "" },
  });
  const review = useForm({
    resolver: zodResolver(
      z.object({ reason: z.string().trim().min(1).max(500) }),
    ),
    defaultValues: { reason: "" },
  });
  const dirty =
    details.formState.isDirty ||
    stock.formState.isDirty ||
    mapping.formState.isDirty ||
    review.formState.isDirty;
  useUnsavedChanges(dirty);
  useEffect(() => {
    modal.current?.showModal();
  }, []);
  useEffect(() => {
    if (tab !== "history" || !variant) return;
    let active = true;
    void localMovementsAction(variant.id).then((result) => {
      if (active) {
        if (result.ok) setMovements(result.data);
        else setHistoryError(result.error);
      }
    });
    return () => {
      active = false;
    };
  }, [tab, variant]);
  const cancel = () => {
    if (
      logic.pending ||
      (dirty && !window.confirm("Discard unsaved SKU changes?"))
    )
      return;
    modal.current?.close();
    close();
  };
  const finish = async (work: Promise<boolean>) => {
    if (await work) {
      modal.current?.close();
      close();
    }
  };

  return (
    <dialog
      ref={modal}
      aria-labelledby="local-sku-title"
      onCancel={(event) => {
        event.preventDefault();
        cancel();
      }}
      className="m-auto max-h-[90vh] w-[min(94vw,52rem)] overflow-y-auto rounded-xl border border-stone-200 bg-white p-6 backdrop:bg-black/30"
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 id="local-sku-title" className="text-xl font-semibold">
            {variant ? variant.label : "Add variant / SKU"}
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Each packaged SKU has its own inventory balance and movement
            history.
          </p>
        </div>
        <button
          type="button"
          onClick={cancel}
          className="min-h-8 text-sm underline"
        >
          Close
        </button>
      </div>
      <div
        role="group"
        aria-label="SKU sections"
        className="mb-5 flex flex-wrap gap-2 border-b border-stone-200 pb-3"
      >
        {["details", ...(variant ? ["stock", "hostinger", "history"] : [])].map(
          (item) => (
            <button
              key={item}
              type="button"
              aria-pressed={tab === item}
              onClick={() => setTab(item)}
              className="rounded-lg px-3 py-2 text-xs capitalize text-stone-500 aria-pressed:bg-stone-100 aria-pressed:text-stone-900"
            >
              {item}
            </button>
          ),
        )}
      </div>
      {logic.message && (
        <p
          role="status"
          className="mb-4 rounded-lg bg-stone-50 p-3 text-xs leading-5 text-stone-600"
        >
          {logic.message}
        </p>
      )}
      {tab === "details" && (
        <form
          onSubmit={(event) =>
            details.handleSubmit((values) =>
              finish(logic.saveSku(id, variant?.revision ?? null, values)),
            )(event)
          }
          noValidate
        >
          <fieldset disabled={logic.pending} className="space-y-4">
            <label className="block text-xs font-medium">
              Variant label
              <Input {...details.register("label")} placeholder="200g pack" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-medium">
                Unique SKU
                <EnvironmentInput kind="sku" {...details.register("sku")} placeholder="RAISIN-200" />
              </label>
              <label className="text-xs font-medium">
                Price · {currency}
                <Input inputMode="decimal" {...details.register("price")} />
              </label>
            </div>
            <label className="flex gap-3 text-xs">
              <input type="checkbox" {...details.register("active")} />
              Active variant
            </label>
            {Object.keys(details.formState.errors).length > 0 && (
              <p role="alert" className="text-xs text-red-800">
                {details.formState.errors.sku?.message || "Enter a label, unique SKU and positive currency-correct price."}
              </p>
            )}
            <Button className="min-h-10 rounded-lg px-4 py-2 text-xs">
              Save SKU details
            </Button>
          </fieldset>
        </form>
      )}
      {tab === "stock" && variant && (
        <form
          onSubmit={(event) =>
            stock.handleSubmit((values) =>
              finish(
                logic.adjust(id, variant.revision, {
                  delta: Number(values.delta),
                  reason: values.reason,
                  requestId,
                }),
              ),
            )(event)
          }
          noValidate
        >
          <fieldset disabled={logic.pending} className="space-y-4">
            <p className="rounded-lg bg-stone-50 p-4 text-sm">
              Local stock: <strong>{variant.on_hand}</strong> · Last confirmed
              Hostinger quantity:{" "}
              <strong>{variant.remote_quantity ?? "Not linked"}</strong>
            </p>
            <label className="block text-xs font-medium">
              Adjustment in units
              <Input
                inputMode="numeric"
                placeholder="e.g. 20 to receive stock, -2 to remove"
                {...stock.register("delta")}
              />
            </label>
            <label className="block text-xs font-medium">
              Reason / reference
              <Input
                {...stock.register("reason")}
                placeholder="Supplier receipt or physical count correction"
              />
            </label>
            <p className="text-xs leading-5 text-stone-500">
              This posts an immutable inventory movement. Synchronize the
              changed quantity separately. A new movement corrects an earlier
              mistake.
            </p>
            {Object.keys(stock.formState.errors).length > 0 && (
              <p role="alert" className="text-xs text-red-800">
                Enter a nonzero whole-unit adjustment and a reason.
              </p>
            )}
            <Button className="min-h-10 rounded-lg px-4 py-2 text-xs">
              Post adjustment
            </Button>
          </fieldset>
        </form>
      )}
      {tab === "hostinger" && variant && (
        <div className="space-y-5">
          <VariantHostingerStatus variant={variant} />
          {!variant.checkout_reference_id ? (
            <>
              <Button
                type="button"
                className="min-h-10 rounded-lg px-4 py-2 text-xs"
                disabled={logic.pending}
                onClick={() => {
                  if (
                    window.confirm(
                      "Continue automatic setup of this physical product in Hostinger? Confirmed creations are reused.",
                    )
                  )
                    void finish(logic.continueSync(id));
                }}
              >
                Continue automatic setup
              </Button>
              {variant.sync_state === "uncertain" && (
                <details className="border-t border-stone-100 pt-4">
                  <summary className="cursor-pointer text-xs font-medium">
                    Recover uncertain creation
                  </summary>
                  <form
                    onSubmit={(event) =>
                      mapping.handleSubmit((values) =>
                        finish(
                          logic.link(id, variant.revision, values.productId),
                        ),
                      )(event)
                    }
                    className="space-y-4 border-t border-stone-100 pt-5"
                  >
                    <h3 className="text-sm font-semibold">
                      Recover a creation with an uncertain outcome
                    </h3>
                    <label className="block text-xs">
                      Hostinger product ID
                      <Input {...mapping.register("productId")} />
                    </label>
                    <p className="text-xs leading-5 text-stone-500">
                      Enter the physical Hostinger product for this packaged
                      option. Checkout details are resolved automatically.
                      Tracked stock is required; an empty local balance adopts
                      its confirmed quantity with an inventory movement.
                    </p>
                    <Button
                      className="min-h-10 rounded-lg px-4 py-2 text-xs"
                      disabled={logic.pending}
                    >
                      Recover existing physical product
                    </Button>
                  </form>
                </details>
              )}
            </>
          ) : (
            <>
              <Button
                type="button"
                className="min-h-10 rounded-lg px-4 py-2 text-xs"
                disabled={logic.pending}
                onClick={() => void finish(logic.sync(id, variant.revision))}
              >
                Reconcile and synchronize
              </Button>
              <p className="text-xs leading-5 text-stone-500">
                Sends local price and quantity after verifying the remote
                baseline. Payment-first items accept orders without provider
                stock enforcement; admins confirm stock in Orders. Local
                publication controls whether the item is enabled.
              </p>
              {(variant.sync_state === "review" ||
                variant.sync_state === "uncertain" ||
                variant.order_review) && (
                <form
                  onSubmit={(event) =>
                    review.handleSubmit((values) =>
                      finish(logic.review(id, variant.revision, values.reason)),
                    )(event)
                  }
                  className="space-y-3 border-t border-stone-100 pt-4"
                >
                  <h3 className="text-sm font-semibold">
                    Accept reviewed quantities
                  </h3>
                  <p className="text-xs leading-5 text-stone-500">
                    Resolve pending orders first. Local and remote quantities
                    must agree; use a reasoned adjustment if returns or physical
                    counts require one. This records your review without another
                    remote stock write.
                  </p>
                  <label className="block text-xs">
                    Review reason
                    <Input {...review.register("reason")} />
                  </label>
                  <Button
                    className="min-h-10 rounded-lg px-4 py-2 text-xs"
                    disabled={logic.pending}
                  >
                    Record review
                  </Button>
                </form>
              )}
            </>
          )}
        </div>
      )}
      {tab === "history" && (
        <div className="space-y-3">
          <p className="text-xs text-stone-500">
            Most recent 50 movements. Posted history is immutable; balances
            reflect chronological posting.
          </p>
          <DataTable
            label="Recent inventory movements"
            rows={movements}
            rowId={(row) => row.id}
            error={historyError}
            empty="No movements recorded yet."
            columns={[
              {
                id: "date",
                label: "Posted",
                render: (row) =>
                  new Date(row.created_at).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  }),
              },
              {
                id: "delta",
                label: "Change",
                numeric: true,
                render: (row) => (row.delta > 0 ? `+${row.delta}` : row.delta),
              },
              {
                id: "balance",
                label: "Balance after",
                numeric: true,
                render: (row) => row.balance_after,
              },
              {
                id: "reason",
                label: "Reason / reference",
                render: (row) => (
                  <div className="min-w-40">
                    <p>{row.reason}</p>
                    <p className="mt-1 break-all text-[10px] text-stone-400">
                      {row.reference}
                    </p>
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}
    </dialog>
  );
}
