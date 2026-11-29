"use client";

import { useState } from "react";

export type GalleryImage = {
  id: string;
  url?: string;
  primary: boolean;
  state?: string;
};
export function SavedImageGallery({
  images,
  pending = false,
  makeMain,
  remove,
}: {
  images: GalleryImage[];
  pending?: boolean;
  makeMain?: (id: string) => void;
  remove?: (id: string) => void;
}) {
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const ordered = [...images].sort(
    (a, b) => Number(b.primary) - Number(a.primary),
  );

  return (
    <div className="mb-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Saved images</h3>
        <span className="text-xs text-stone-400">
          {images.length} {images.length === 1 ? "image" : "images"}
        </span>
      </div>
      {!images.length ? (
        <div className="rounded-lg bg-stone-50 px-5 py-8 text-center">
          <p className="text-sm font-medium text-stone-600">
            Your product gallery starts here
          </p>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-stone-400">
            Add clear product images below. The main image appears first in your
            storefront.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {ordered.map((image, index) => (
            <figure
              key={image.id}
              className={`min-w-0 overflow-hidden rounded-lg border ${image.primary ? "border-[#7c9c88]" : "border-stone-200"}`}
            >
              <div className="relative flex aspect-square items-center justify-center bg-stone-50 p-3">
                {image.url && !failed[image.id] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={image.url}
                    alt={`Saved product image ${index + 1}`}
                    onError={() =>
                      setFailed((current) => ({ ...current, [image.id]: true }))
                    }
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="px-2 text-center text-xs text-stone-400">
                    {image.state === "Attached"
                      ? "Uploaded to product"
                      : "Preview unavailable"}
                  </span>
                )}
                {image.primary && (
                  <span className="absolute top-2 left-2 rounded bg-[#244b3f] px-2 py-1 text-[10px] font-medium text-white">
                    Main image
                  </span>
                )}
              </div>
              <figcaption className="border-t border-stone-100 px-3 py-2 text-xs text-stone-500">
                <span>Image {index + 1}</span>
                {image.state && (
                  <span className="mt-1 block text-[10px]">{image.state}</span>
                )}
              </figcaption>
              {(makeMain || remove) && (
                <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-stone-100 px-3 py-2 text-[11px]">
                  {makeMain && !image.primary && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => makeMain(image.id)}
                      className="min-h-7 text-[#244b3f] underline disabled:opacity-40"
                      aria-label={`Make image ${index + 1} main`}
                    >
                      Make main
                    </button>
                  )}
                  {remove && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => remove(image.id)}
                      className="min-h-7 text-red-800 underline disabled:opacity-40"
                      aria-label={`Remove saved image ${index + 1}`}
                    >
                      Remove
                    </button>
                  )}
                </div>
              )}
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
