"use client";

import { baseTestName } from "@/shared/utils/app-environment";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { safeListReturn } from "@/shared/utils/admin-table";
import { useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";
import type { ProductDraft } from "@/shared/database/drafts";
import { createProductSchema } from "@/shared/types/admin";
import type { PictureBatchResult } from "@/features/admin/image-useLogic";
import {
  draftAction,
  manageDraftPictureAction,
  saveDraftAction,
  uploadDraftImageAction,
  publishDraftAction,
} from "@/features/admin/actions";

export function useDraftLogic(initial: ProductDraft) {
  const router = useRouter();
  const search = useSearchParams();
  const [draft, setDraft] = useState(initial);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const form = useForm({
    resolver: zodResolver(createProductSchema),
    defaultValues: {
      name: initial.is_test ? baseTestName(initial.name) : initial.name,
      description: initial.description,
      price: initial.price,
      requestId: initial.id,
    },
  });
  const dirty = form.formState.isDirty;
  useUnsavedChanges(dirty);
  async function run(work: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setMessage("");
    try {
      await work();
    } catch {
      setMessage(
        "Operation could not be confirmed. Reload this draft before retrying.",
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  const save = (event?: React.BaseSyntheticEvent) =>
    form.handleSubmit((values) =>
      run(async () => {
        const result = await saveDraftAction(draft.id, draft.revision, values);
        if (!result.ok) {
          setMessage(result.error);
          return;
        }
        setDraft(result.data);
        form.reset({ ...values });
        setMessage("Draft details saved. Product is still unpublished.");
      }),
    )(event);
  async function upload(files: File[]): Promise<PictureBatchResult> {
    const outcome: PictureBatchResult = { completed: 0 };
    await run(async () => {
      let latest = draft;
      for (const file of files) {
        const data = new FormData();
        data.set("picture", file);
        try {
          const result = await uploadDraftImageAction(
            latest.id,
            latest.revision,
            data,
          );
          if (!result.ok) {
            setMessage(`${outcome.completed} pictures saved. ${result.error}`);
            outcome.needsReview = result.requiresReview;
            return;
          }
          latest = result.data;
          setDraft(latest);
          outcome.completed++;
        } catch {
          outcome.needsReview = true;
          setMessage(
            "Picture save could not be confirmed. Reload and review saved pictures before retrying.",
          );
          return;
        }
      }
      setMessage(`${outcome.completed} draft pictures saved privately.`);
    });
    return outcome;
  }
  const managePicture = (imageId: string, operation: "primary" | "remove") =>
    run(async () => {
      if (
        operation === "remove" &&
        !window.confirm("Remove this picture from the private draft?")
      )
        return;
      const result = await manageDraftPictureAction(
        draft.id,
        draft.revision,
        imageId,
        operation,
      );
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setDraft(result.data);
      setMessage(
        operation === "primary"
          ? "Main picture updated."
          : "Draft picture removed.",
      );
    });
  const publish = () =>
    run(async () => {
      if (dirty) {
        setMessage("Save your draft details before publishing.");
        return;
      }
      if (
        !window.confirm(
          "Publish this product now? It becomes public immediately. Its saved pictures will attach just after creation.",
        )
      )
        return;
      let result = await publishDraftAction(draft.id, draft.revision);
      while (
        result.ok &&
        !result.data.imageError &&
        (result.data.remainingPictures ?? 0) > 0
      ) {
        const productId = result.data.productId;
        setDraft((current) => ({ ...current, product_id: productId }));
        setMessage(
          `Product published. ${result.data.remainingPictures} pictures remaining to attach…`,
        );
        result = await publishDraftAction(draft.id, draft.revision);
      }
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      const publication = result.data;
      if (publication.imageError) {
        const refreshed = await draftAction(draft.id);
        if (refreshed.ok) setDraft(refreshed.data);
        else
          setDraft((current) => ({
            ...current,
            product_id: publication.productId,
          }));
        setMessage(publication.imageError);
        return;
      }
      const returnTo = safeListReturn(search.get("returnTo"));
      router.replace(
        `/admin/products/${publication.productId}?returnTo=${encodeURIComponent(returnTo)}`,
      );
      router.refresh();
    });
  return {
    draft,
    form,
    save,
    upload,
    publish,
    managePicture,
    message,
    pending,
  };
}
