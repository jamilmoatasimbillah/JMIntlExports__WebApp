"use client";

import { useGalleryLogic } from "@/shared/hooks/product-gallery-useLogic";
import type { StorefrontProduct } from "@/shared/types/storefront";
import { productGalleryImages } from "@/shared/utils/product-gallery";

export function ProductImage({
  product,
  className,
}: {
  product: Pick<StorefrontProduct, "title" | "thumbnail" | "images">;
  className?: string;
}) {
  const gallery = useGalleryLogic(productGalleryImages(product));

  return gallery.current ? (
    // Catalogue images use the public image endpoint or validated merchant HTTPS URLs.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={gallery.current}
      alt={product.title}
      width={440}
      height={330}
      loading="lazy"
      onError={() => gallery.fail(gallery.current)}
      className={className}
    />
  ) : (
    <span
      className={`flex items-center justify-center text-sm text-stone-500 ${className ?? ""}`}
    >
      Image coming soon
    </span>
  );
}
