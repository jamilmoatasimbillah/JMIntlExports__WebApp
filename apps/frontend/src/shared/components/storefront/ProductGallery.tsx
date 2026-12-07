"use client";

import type { StorefrontProduct } from "@/shared/types/storefront";
import { productGalleryImages } from "@/shared/utils/product-gallery";
import { useGalleryLogic } from "@/shared/hooks/product-gallery-useLogic";

export function ProductGallery({
  product,
  onSale,
}: {
  product: StorefrontProduct;
  onSale?: boolean | null;
}) {
  const gallery = useGalleryLogic(productGalleryImages(product));
  return (
    <section
      aria-label={`${product.title} pictures`}
      onKeyDown={gallery.keyDown}
      className="relative flex min-w-0 flex-col justify-center bg-[#eeeee5] p-6 sm:p-10"
    >
      {onSale && (
        <span className="absolute top-5 left-5 z-10 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#244b3f]">
          Special price
        </span>
      )}
      <div className="flex min-h-72 items-center justify-center">
        {gallery.current ? (
          // Merchant-provided images remain public HTTPS URLs, without a server image proxy.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={gallery.current}
            src={gallery.current}
            alt={`${product.title} — picture ${gallery.index + 1}`}
            width={440}
            height={440}
            onError={() => gallery.fail(gallery.current)}
            className="h-72 w-full object-contain sm:h-96"
          />
        ) : (
          <span className="text-sm text-stone-500">
            Product image coming soon
          </span>
        )}
      </div>
      {gallery.visible.length > 1 && (
        <>
          <div className="mt-4 flex items-center justify-between gap-3 text-sm">
            <button
              type="button"
              onClick={() => gallery.move(-1)}
              aria-label={`Previous picture of ${product.title}`}
              className="min-h-11 rounded-full border border-stone-400 px-4 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              ←
            </button>
            <p role="status" aria-live="polite">
              Picture {gallery.index + 1} of {gallery.visible.length}
            </p>
            <button
              type="button"
              onClick={() => gallery.move(1)}
              aria-label={`Next picture of ${product.title}`}
              className="min-h-11 rounded-full border border-stone-400 px-4 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              →
            </button>
          </div>
          <div
            className="mt-4 flex gap-2 overflow-x-auto pb-2"
            aria-label="Choose a product picture"
          >
            {gallery.visible.map((url, index) => (
              <button
                key={url}
                type="button"
                aria-label={`Show picture ${index + 1} of ${product.title}`}
                aria-pressed={gallery.current === url}
                onClick={() => gallery.choose(url)}
                className="h-16 w-16 shrink-0 rounded-xl border-2 border-transparent bg-white p-1 aria-pressed:border-[#244b3f] focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt=""
                  onError={() => gallery.fail(url)}
                  loading="lazy"
                  className="h-full w-full rounded-lg object-contain"
                />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
