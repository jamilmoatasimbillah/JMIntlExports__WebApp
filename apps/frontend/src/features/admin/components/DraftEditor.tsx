"use client";

import { EnvironmentInput } from "@/features/admin/components/EnvironmentInput";

import Link from "next/link";

import type { ProductDraft } from "@/shared/database/drafts";
import { Button } from "@/shared/ui/atoms/Button";
import { Input, inputClass } from "@/shared/ui/atoms/Input";
import {
  EditorHeader,
  EditorSection,
} from "@/features/admin/components/AdminEditorLayout";
import { SavedImageGallery } from "@/features/admin/components/SavedImageGallery";
import { ProductPictureForm } from "@/features/admin/components/ProductPictureForm";
import { useDraftLogic } from "@/features/admin/draft-useLogic";

export function DraftEditor({ initial }: { initial: ProductDraft }) {
  const logic = useDraftLogic(initial);
  const needsReview =
    logic.draft.publication_started && !logic.draft.product_id;
  const live = !!logic.draft.product_id;
  const editable = !live && !needsReview;
  const state = needsReview
    ? "Publication needs review"
    : live
      ? "Live · publication follow-up"
      : "Private draft";
  const gallery = logic.draft.images.map((picture) => ({
    id: picture.id,
    url: picture.has_bytes
      ? `/admin/drafts/${logic.draft.id}/image?image=${picture.id}&revision=${logic.draft.revision}`
      : undefined,
    primary: picture.is_primary,
    state:
      picture.state === "attached"
        ? "Attached"
        : picture.state === "uncertain" || picture.state === "uploading"
          ? "Needs review"
          : live
            ? "Waiting to attach"
            : "Saved privately",
  }));

  return (
    <main className="min-w-0">
      <EditorHeader
        title={logic.draft.name}
        state={state}
        subtitle={
          live
            ? "Your product is already live. Review the remaining image attachments without creating another product."
            : needsReview
              ? "A publication attempt needs reconciliation before this draft can be edited or published again."
              : "Prepare your product details and image gallery. Everything stays private until you explicitly publish."
        }
      />
      {logic.message && (
        <p
          role="status"
          aria-live="polite"
          className="mb-5 rounded-lg border border-stone-200 bg-white px-4 py-3 text-sm text-stone-600"
        >
          {logic.message}
        </p>
      )}
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-6">
          {editable && (
            <form onSubmit={logic.save} noValidate>
              <EditorSection
                title="Draft details"
                description="Save changes here before publishing. Images are saved separately."
                footer={
                  <>
                    <span className="text-xs text-stone-400">
                      Saves private details only
                    </span>
                    <div className="flex gap-4">
                      <button
                        type="button"
                        disabled={logic.pending}
                        onClick={() => logic.form.reset()}
                        className="text-xs text-stone-500 underline"
                      >
                        Cancel changes
                      </button>
                      <Button
                        className="min-h-10 rounded-lg px-4 py-2 text-xs"
                        disabled={logic.pending}
                      >
                        {logic.pending ? "Saving…" : "Save details"}
                      </Button>
                    </div>
                  </>
                }
              >
                <fieldset disabled={logic.pending} className="space-y-5">
                  <div>
                    <label
                      htmlFor="draft-name"
                      className="text-xs font-medium text-stone-600"
                    >
                      Product name
                    </label>
                    <EnvironmentInput
                      id="draft-name"
                      aria-invalid={!!logic.form.formState.errors.name}
                      {...logic.form.register("name")}
                    />
                    {logic.form.formState.errors.name && (
                      <p role="alert" className="mt-2 text-xs text-red-800">
                        Enter a product name of 1–200 characters.
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="draft-description"
                      className="text-xs font-medium text-stone-600"
                    >
                      Description
                    </label>
                    <textarea
                      id="draft-description"
                      rows={6}
                      className={inputClass}
                      {...logic.form.register("description")}
                    />
                  </div>
                  <div className="max-w-xs border-t border-stone-100 pt-5">
                    <label
                      htmlFor="draft-price"
                      className="text-xs font-medium text-stone-600"
                    >
                      Initial price · {logic.draft.currency.toUpperCase()}
                    </label>
                    <Input
                      id="draft-price"
                      inputMode="decimal"
                      aria-invalid={!!logic.form.formState.errors.price}
                      {...logic.form.register("price")}
                    />
                    <p className="mt-2 text-xs text-stone-400">
                      Positive price per unit. This draft price is not a live
                      price update.
                    </p>
                    {logic.form.formState.errors.price && (
                      <p role="alert" className="mt-2 text-xs text-red-800">
                        Enter a positive initial price.
                      </p>
                    )}
                  </div>
                </fieldset>
              </EditorSection>
            </form>
          )}
          <EditorSection
            title="Product images"
            description={
              editable
                ? "Saved draft images stay private. Choose the main image and add more below."
                : "Review each image's publication state. Uncertain attachments need manual review."
            }
          >
            <SavedImageGallery
              images={gallery}
              pending={logic.pending}
              makeMain={
                editable
                  ? (id) => logic.managePicture(id, "primary")
                  : undefined
              }
              remove={
                editable ? (id) => logic.managePicture(id, "remove") : undefined
              }
            />
            {editable && (
              <ProductPictureForm
                draft
                upload={logic.upload}
                pending={logic.pending}
                savedCount={logic.draft.images.length}
              />
            )}
            {live && (
              <Link
                href={`/admin/products/${logic.draft.product_id}`}
                className="inline-block text-xs text-[#244b3f] underline"
              >
                Open the live product gallery →
              </Link>
            )}
          </EditorSection>
        </div>
        <aside className="min-w-0 space-y-6">
          <EditorSection
            title={
              needsReview
                ? "Review required"
                : live
                  ? "Finish publication"
                  : "Publish product"
            }
            description={state}
            footer={
              <Button
                type="button"
                className="min-h-10 w-full rounded-lg px-4 py-2 text-xs"
                disabled={logic.pending || needsReview}
                onClick={logic.publish}
              >
                {logic.pending
                  ? "Working…"
                  : needsReview
                    ? "Reconciliation required"
                    : live
                      ? "Continue image attachment"
                      : "Publish product"}
              </Button>
            }
          >
            <p className="text-xs leading-6 text-stone-500">
              {needsReview
                ? "Publication may already have reached Hostinger. Review the catalogue and reconcile this draft with the site operator before publishing another copy. Fresh publication is blocked."
                : live
                  ? "The product already exists. This action continues only the remaining confirmed-safe image uploads; it never creates another product."
                  : "Publishing makes this product public immediately. Saved images attach just after creation. If an attachment fails, the product can be live without all its images."}
            </p>
            {!needsReview && (
              <p className="mt-4 rounded-lg bg-stone-50 p-3 text-xs leading-5 text-stone-500">
                {live
                  ? "Check the live gallery before retrying an uncertain attachment."
                  : "Save your changes and review the main image first. Tracked stock must be configured before physical products can accept orders."}
              </p>
            )}
          </EditorSection>
          <EditorSection title="Draft overview">
            <dl className="space-y-4 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-stone-400">Images</dt>
                <dd>{logic.draft.images.length} / 10</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone-400">Attached</dt>
                <dd>
                  {
                    logic.draft.images.filter(
                      (image) => image.state === "attached",
                    ).length
                  }
                </dd>
              </div>
              <div>
                <dt className="text-stone-400">Draft ID</dt>
                <dd className="mt-2 break-all font-mono text-[11px] text-stone-500">
                  {logic.draft.id}
                </dd>
              </div>
            </dl>
          </EditorSection>
        </aside>
      </div>
    </main>
  );
}
