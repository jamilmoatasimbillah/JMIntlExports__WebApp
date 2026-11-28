import type { StorefrontProduct } from "@/shared/types/storefront";
import { safeImageUrl } from "@/shared/utils/storefront";

export function productGalleryImages(
  product: Pick<StorefrontProduct, "thumbnail" | "images">,
): string[] {
  const candidates = [
    product.thumbnail,
    ...[...(product.images ?? [])]
      .filter((image) => !image.type || image.type === "image")
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((image) => image.url),
  ];
  return [
    ...new Set(
      candidates
        .map((value) => safeImageUrl(value ?? null))
        .filter((value): value is string => !!value),
    ),
  ];
}
