import "server-only";

import { z } from "zod";

import { BaseApi } from "@/shared/api/_base.api";

// This exact origin and bucket were verified from the provider's signed grant.
export const imageUploadGrantSchema = z.object({
  upload_url: z.url().refine((value) => {
    const url = new URL(value);
    return (
      url.origin === "https://storage.googleapis.com" &&
      url.pathname === "/ecommerce-quarantine-euw2/" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  }, "Unexpected upload destination."),
  fields: z.record(z.string(), z.string()),
  object_name: z.string().min(1).max(1000),
  max_bytes: z.number().int().positive(),
});

export class ImageUploadApi extends BaseApi {
  constructor() {
    super("https://storage.googleapis.com");
  }

  async upload(grant: z.infer<typeof imageUploadGrantSchema>, file: File) {
    const input = imageUploadGrantSchema.parse(grant);
    const form = new FormData();

    for (const [key, value] of Object.entries(input.fields))
      form.append(key, value);
    form.append("file", file, "product-image");
    await this.postMultipart(input.upload_url, form);
  }
}
