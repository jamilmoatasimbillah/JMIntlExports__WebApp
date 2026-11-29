import { Button } from "@/shared/ui/atoms/Button";
import type { CatalogueProduct } from "@/shared/types/catalogue";

export function CatalogueSyncStatus({
  product,
  pending,
  continueSync,
  variantCount = 1,
}: {
  product: Pick<CatalogueProduct, "automation_state" | "automation_error">;
  pending: boolean;
  continueSync: () => void;
  variantCount?: number;
}) {
  const label = {
    pending: "Synchronization pending",
    partial: variantCount
      ? "Physical products synchronized; category pending"
      : "Product saved; add variants to begin setup",
    review: "Synchronization needs review",
  }[product.automation_state];

  return (
    <div className="mt-4 space-y-3 text-xs leading-6">
      <p className="font-medium">{label}</p>

      <p role="status" className="text-stone-500">
        {product.automation_error ||
          (product.automation_state === "partial"
            ? variantCount
              ? "Changes are saved in PostgreSQL and mirrored to the Hostinger physical products."
              : "Add a variant to create its Hostinger physical product automatically."
            : "Saved locally. Synchronization has not finished.")}
      </p>

      <p className="text-amber-900">
        Category grouping is pending: Hostinger does not expose category
        creation or renaming through its documented API.
      </p>

      <Button
        type="button"
        disabled={pending}
        onClick={continueSync}
        className="min-h-10 w-full rounded-lg px-4 py-2 text-xs"
      >
        {pending ? "Synchronizing…" : "Continue synchronization"}
      </Button>
    </div>
  );
}
