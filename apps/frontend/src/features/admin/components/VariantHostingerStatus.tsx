import type { CatalogueVariant } from "@/shared/types/catalogue";

type Setup = Pick<
  CatalogueVariant,
  | "hostinger_product_id"
  | "checkout_reference_id"
  | "created_product_id"
  | "creation_state"
  | "order_review"
  | "sync_state"
  | "sync_error"
>;

export function VariantHostingerStatus({ variant }: { variant: Setup }) {
  const productId = variant.hostinger_product_id ?? variant.created_product_id;
  const incomplete = !!productId && !variant.checkout_reference_id;
  const uncertain = !productId && !!variant.creation_state;
  const state = variant.order_review
    ? "Order review required"
    : incomplete
      ? "Created — setup incomplete"
      : uncertain
        ? "Creation outcome needs review"
        : variant.checkout_reference_id
          ? variant.sync_state
          : "Setup not started";

  return (
    <div className="rounded-lg bg-stone-50 p-4 text-xs leading-6">
      <p>
        State: <strong>{state}</strong>
      </p>

      <p className="break-all">
        Physical product:{" "}
        {productId ?? (uncertain ? "Not yet confirmed" : "Not yet created")}
      </p>

      {incomplete && (
        <p className="mt-2 text-stone-600">
          Hostinger has created this product. Stock tracking and checkout setup
          still need to finish. Continue setup to reuse this existing product.
        </p>
      )}

      {variant.sync_error && (
        <p className="mt-2 text-amber-900">{variant.sync_error}</p>
      )}
    </div>
  );
}
