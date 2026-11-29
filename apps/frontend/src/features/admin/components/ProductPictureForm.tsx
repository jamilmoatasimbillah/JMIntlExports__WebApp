"use client";

import { Button } from "@/shared/ui/atoms/Button";
import type { PictureBatchResult } from "@/features/admin/image-useLogic";
import { useImageLogic } from "@/features/admin/image-useLogic";
import { ImageSelection } from "@/features/admin/components/ImageSelection";

export function ProductPictureForm({
  upload,
  pending = false,
  draft = false,
  savedCount = 0,
  catalogueStatus,
}: {
  upload: (files: File[], primary: boolean) => Promise<PictureBatchResult>;
  pending?: boolean;
  draft?: boolean;
  savedCount?: number;
  catalogueStatus?: string;
}) {
  const capacity =
    draft || catalogueStatus ? Math.max(0, 10 - savedCount) : undefined;
  const logic = useImageLogic(upload, capacity);
  const busy = pending || logic.form.formState.isSubmitting;

  return (
    <form
      onSubmit={logic.submit}
      noValidate
      className="space-y-4 border-t border-stone-100 pt-5"
    >
      <div>
        <h3 className="text-sm font-semibold">Add images</h3>
        <p className="mt-1 text-xs leading-5 text-stone-500">
          {catalogueStatus
            ? catalogueStatus === "published"
              ? "Select and review images before saving them to the published catalogue."
              : "Select and review images before saving them to this private catalogue product."
            : draft
              ? "Select and review your images, then save them to this private draft."
              : "Select and review new images before uploading them to the live product."}
        </p>
      </div>
      <fieldset disabled={busy || logic.needsReview} className="space-y-4">
        <ImageSelection
          registration={logic.form.register("picture", {
            onChange: logic.choose,
          })}
          previews={logic.previews}
          clear={logic.clearSelection}
          capacity={capacity}
          error={logic.form.formState.errors.picture?.message}
        />
        {!draft && !catalogueStatus && logic.previews.length > 0 && (
          <label className="flex items-center gap-3 rounded-lg bg-stone-50 p-3 text-xs leading-5">
            <input type="checkbox" {...logic.form.register("primary")} />
            Use the first selected image as the main product image
          </label>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-stone-50 px-4 py-3">
          <p role="status" className="text-xs text-stone-500">
            {busy
              ? "Saving images… Keep this page open."
              : logic.previews.length
                ? `${logic.previews.length} images ready to ${draft || catalogueStatus ? "save" : "upload"}`
                : "No images selected"}
          </p>
          <Button
            className="min-h-10 rounded-lg px-4 py-2 text-xs"
            disabled={!logic.previews.length}
          >
            {busy
              ? "Saving…"
              : draft || catalogueStatus
                ? "Save selected images"
                : "Upload selected images"}
          </Button>
        </div>
      </fieldset>
      {logic.needsReview && (
        <p
          role="alert"
          className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900"
        >
          An upload could not be confirmed. Reload and review the saved gallery
          before another upload. Confirmed images will not be repeated.
        </p>
      )}
    </form>
  );
}
