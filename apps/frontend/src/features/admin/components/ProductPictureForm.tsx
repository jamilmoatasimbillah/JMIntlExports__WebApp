"use client";

import { Input } from "@/shared/ui/atoms/Input";
import { Button } from "@/shared/ui/atoms/Button";
import type { PictureBatchResult } from "@/features/admin/image-useLogic";
import { useImageLogic } from "@/features/admin/image-useLogic";

export function ProductPictureForm({
  upload,
  pending = false,
  draft = false,
}: {
  upload: (files: File[], primary: boolean) => Promise<PictureBatchResult>;
  pending?: boolean;
  draft?: boolean;
}) {
  const logic = useImageLogic(upload);
  return (
    <form
      onSubmit={logic.submit}
      noValidate
      className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6"
    >
      <h2 className="font-serif text-2xl">
        {draft ? "Draft pictures" : "Upload product pictures"}
      </h2>
      <p className="text-sm leading-6 text-stone-600">
        JPEG, PNG, GIF, or WebP. Up to 10 pictures per batch, 15 MiB each.{" "}
        {draft
          ? "Pictures stay private until you publish. A draft can hold up to 10 pictures."
          : "New pictures are added without deleting existing pictures."}
      </p>
      <fieldset
        disabled={
          pending || logic.form.formState.isSubmitting || logic.needsReview
        }
        className="space-y-5"
      >
        <label className="block text-sm font-semibold">
          Pictures
          <Input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/gif,image/webp"
            aria-invalid={!!logic.form.formState.errors.picture}
            {...logic.form.register("picture", { onChange: logic.choose })}
          />
        </label>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {logic.previews.map((picture, index) => (
            <figure key={picture.url}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={picture.url}
                alt={`Selected picture ${index + 1}`}
                className="h-28 w-full rounded-lg object-contain"
              />
              <figcaption className="mt-1 truncate text-xs text-stone-500">
                {picture.name}
              </figcaption>
            </figure>
          ))}
        </div>
        {logic.previews.length > 0 && (
          <p role="status" className="text-xs text-stone-500">
            {logic.previews.length} pictures waiting to upload.
          </p>
        )}
        {!draft && (
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" {...logic.form.register("primary")} />
            Use the first selected picture as main picture
          </label>
        )}
        {logic.form.formState.errors.picture && (
          <p role="alert" className="text-sm text-red-800">
            {logic.form.formState.errors.picture.message}
          </p>
        )}
        <Button>
          {logic.form.formState.isSubmitting
            ? "Uploading…"
            : draft
              ? "Add draft pictures"
              : "Upload pictures"}
        </Button>
      </fieldset>
      {logic.needsReview && (
        <p role="alert" className="text-sm text-red-800">
          Reload this page and review saved pictures before another upload.
        </p>
      )}
    </form>
  );
}
