import { AdminError } from "@/shared/utils/admin-error";

export const maxImageBytes = 15 * 1024 * 1024;
export const imageTypes = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
] as const;

export function validateImageFile(file: File) {
  if (!file.size || file.size > maxImageBytes)
    throw new AdminError("Choose a picture between 1 byte and 15 MiB.");
  if (!imageTypes.includes(file.type as (typeof imageTypes)[number]))
    throw new AdminError("Choose a JPEG, PNG, GIF, or WebP picture.");
}

export async function validateImage(file: File) {
  validateImageFile(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const match = (signature: number[], offset = 0) =>
    signature.every((value, index) => bytes[offset + index] === value);
  const png = match([137, 80, 78, 71, 13, 10, 26, 10]);
  const jpeg = match([255, 216, 255]);
  const gif =
    match([71, 73, 70, 56]) && [55, 57].includes(bytes[4]) && bytes[5] === 97;
  const webp = match([82, 73, 70, 70]) && match([87, 69, 66, 80], 8);
  const type = png
    ? "image/png"
    : jpeg
      ? "image/jpeg"
      : gif
        ? "image/gif"
        : webp
          ? "image/webp"
          : "";

  if (file.type !== type)
    throw new AdminError(
      "Picture contents do not match a supported image format.",
    );

  return { bytes, type };
}

export const maxDraftPictures = 10;
export function validateImageSelection(files: File[]) {
  if (!files.length || files.length > maxDraftPictures)
    throw new AdminError("Choose between 1 and 10 pictures per upload batch.");
  files.forEach(validateImageFile);
}
