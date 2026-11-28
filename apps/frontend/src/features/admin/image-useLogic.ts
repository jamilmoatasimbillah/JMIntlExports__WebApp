"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { validateImageSelection } from "@/shared/utils/product-image";

export interface PictureBatchResult {
  completed: number;
  needsReview?: boolean;
}
export function usePicturePreview() {
  const [previews, setPreviews] = useState<{ url: string; name: string }[]>([]);
  useEffect(
    () => () => {
      previews.forEach((picture) => URL.revokeObjectURL(picture.url));
    },
    [previews],
  );
  function select(files: File[]) {
    setPreviews(
      files
        .slice(0, 10)
        .filter((file) => file.type.startsWith("image/"))
        .map((file) => ({ url: URL.createObjectURL(file), name: file.name })),
    );
  }
  return {
    previews,
    select,
    choose: (event: { target: { files: FileList | null } }) =>
      select(Array.from(event.target.files ?? [])),
    clear: () => setPreviews([]),
  };
}
const schema = z.object({
  picture: z.custom<FileList>().superRefine((files, ctx) => {
    try {
      validateImageSelection(Array.from(files ?? []));
    } catch (error) {
      ctx.addIssue({
        code: "custom",
        message:
          error instanceof Error ? error.message : "Choose valid pictures.",
      });
    }
  }),
  primary: z.boolean(),
});
export function useImageLogic(
  upload: (files: File[], primary: boolean) => Promise<PictureBatchResult>,
) {
  const picture = usePicturePreview();
  const [remaining, setRemaining] = useState<File[] | null>(null);
  const [needsReview, setNeedsReview] = useState(false);
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { primary: true },
  });
  const submit = form.handleSubmit(async (values) => {
    if (needsReview) return;
    const files = remaining ?? Array.from(values.picture);
    try {
      const result = await upload(files, values.primary);
      const pending = files.slice(result.completed);
      setNeedsReview(!!result.needsReview);
      if (!pending.length) {
        form.reset();
        setRemaining(null);
        picture.clear();
        return;
      }
      setRemaining(pending);
      picture.select(pending);
      if (result.completed) form.setValue("primary", false);
    } catch {
      setNeedsReview(true);
      form.setError("picture", {
        message:
          "Upload could not be confirmed. Reload and review saved pictures before retrying.",
      });
    }
  });
  function choose(event: { target: { files: FileList | null } }) {
    setRemaining(null);
    picture.choose(event);
  }
  return { form, submit, ...picture, choose, needsReview };
}
