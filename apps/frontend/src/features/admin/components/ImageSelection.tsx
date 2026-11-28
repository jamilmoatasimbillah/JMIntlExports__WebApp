"use client";

import { useId } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

export function ImageSelection({
  registration,
  previews,
  clear,
  capacity,
  error,
}: {
  registration: UseFormRegisterReturn;
  previews: { url: string; name: string }[];
  clear: () => void;
  capacity?: number;
  error?: string;
}) {
  const id = useId();
  return (
    <div className="space-y-4">
      <div className="relative rounded-lg border border-dashed border-stone-300 bg-stone-50/70 p-5 text-center focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#244b3f] sm:p-7">
        <span
          aria-hidden="true"
          className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-xl text-[#244b3f]"
        >
          +
        </span>
        <label
          htmlFor={id}
          className="cursor-pointer text-sm font-semibold text-[#244b3f]"
        >
          Choose images
          <input
            id={id}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/gif,image/webp"
            className="sr-only"
            disabled={capacity === 0}
            aria-invalid={!!error}
            aria-describedby={`${id}-help${error ? ` ${id}-error` : ""}`}
            {...registration}
          />
        </label>
        <p
          id={`${id}-help`}
          className="mx-auto mt-2 max-w-sm text-xs leading-5 text-stone-500"
        >
          JPEG, PNG, GIF or WebP · up to 15 MiB each.
          <br />
          {capacity === undefined
            ? "Select up to 10 images per upload."
            : capacity
              ? `${capacity} of 10 draft image slots available.`
              : "All 10 image slots are filled. Remove a saved draft image to add another."}
        </p>
      </div>
      {!!previews.length && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-stone-700">
              Review selection · {previews.length} queued
            </h3>
            <button
              type="button"
              onClick={clear}
              className="min-h-7 text-xs text-stone-500 underline"
            >
              Clear selection
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {previews.map((picture, index) => (
              <figure
                key={picture.url}
                className="min-w-0 overflow-hidden rounded-lg border border-stone-200"
              >
                <div className="relative flex aspect-square items-center justify-center bg-stone-50 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={picture.url}
                    alt={`Selected image ${index + 1}`}
                    className="h-full w-full object-contain"
                  />
                  <span className="absolute top-2 left-2 rounded bg-white px-2 py-1 text-[10px] font-medium text-stone-500">
                    Queued
                  </span>
                </div>
                <figcaption className="break-all border-t border-stone-100 p-2 text-[11px] leading-4 text-stone-500">
                  {picture.name}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
