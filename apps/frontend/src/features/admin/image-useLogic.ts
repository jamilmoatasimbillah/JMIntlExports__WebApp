"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { validateImageFile } from "@/shared/utils/product-image";

export function usePicturePreview() {
  const [preview, setPreview] = useState("");
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  function choose(event: { target: { files: FileList | null } }) {
    const file = event.target.files?.[0];
    setPreview(
      file && file.type.startsWith("image/") ? URL.createObjectURL(file) : "",
    );
  }
  return { preview, choose, clear: () => setPreview("") };
}

const schema = z.object({
  picture: z.custom<FileList>().superRefine((files, ctx) => {
    const file = files?.[0];
    try {
      if (!file) throw new Error("Choose a picture.");
      validateImageFile(file);
    } catch (error) {
      ctx.addIssue({
        code: "custom",
        message:
          error instanceof Error ? error.message : "Choose a valid picture.",
      });
    }
  }),
  primary: z.boolean(),
});

export function useImageLogic(
  upload: (file: File, primary: boolean) => Promise<boolean>,
) {
  const picture = usePicturePreview();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { primary: true },
  });
  const submit = form.handleSubmit(async (values) => {
    try {
      if (await upload(values.picture[0], values.primary)) {
        form.reset();
        picture.clear();
      }
    } catch {
      form.setError("picture", {
        message:
          "Upload could not be confirmed. Reload the product before retrying.",
      });
    }
  });
  return { form, submit, ...picture };
}
