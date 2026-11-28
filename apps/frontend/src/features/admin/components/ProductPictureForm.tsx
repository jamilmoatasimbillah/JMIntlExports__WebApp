"use client";

import { Input } from "@/shared/ui/atoms/Input";
import { Button } from "@/shared/ui/atoms/Button";
import { useImageLogic } from "@/features/admin/image-useLogic";

export function ProductPictureForm({
  upload,
  pending = false,
  draft = false,
}: {
  upload: (file: File, primary: boolean) => Promise<boolean>;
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
        {draft ? "Draft picture" : "Upload a product picture"}
      </h2>
      <p className="text-sm leading-6 text-stone-600">
        JPEG, PNG, GIF, or WebP. Maximum 15 MiB.{" "}
        {draft
          ? "The picture is saved privately until you publish."
          : "New pictures are added without deleting existing pictures."}
      </p>
      <fieldset
        disabled={pending || logic.form.formState.isSubmitting}
        className="space-y-5"
      >
        <label className="block text-sm font-semibold">
          Picture
          <Input
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            aria-invalid={!!logic.form.formState.errors.picture}
            {...logic.form.register("picture", { onChange: logic.choose })}
          />
        </label>
        {logic.preview && (
          // Local object URL is revoked when the selection changes or the form unmounts.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logic.preview}
            alt="Selected picture preview"
            className="max-h-64 max-w-full rounded-xl object-contain"
          />
        )}
        {!draft && (
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" {...logic.form.register("primary")} />
            Use as main picture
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
              ? "Save draft picture"
              : "Upload picture"}
        </Button>
      </fieldset>
    </form>
  );
}
