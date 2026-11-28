"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { ProductDraft } from "@/shared/database/drafts";
import { createProductSchema } from "@/shared/types/admin";
import {
  saveDraftAction,
  uploadDraftImageAction,
  publishDraftAction,
} from "@/features/admin/actions";

export function useDraftLogic(initial: ProductDraft) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const form = useForm({
    resolver: zodResolver(createProductSchema),
    defaultValues: {
      name: initial.name,
      description: initial.description,
      price: initial.price,
      requestId: initial.id,
    },
  });
  const dirty = form.formState.isDirty;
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
  async function upload(file: File) {
    let success = false;
    await run(async () => {
      const data = new FormData();
      data.set("picture", file);
      const result = await uploadDraftImageAction(
        draft.id,
        draft.revision,
        data,
      );
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setDraft(result.data);
      setMessage("Draft picture saved privately.");
      success = true;
    });
    return success;
  }
  const publish = () =>
    run(async () => {
      if (dirty) {
        setMessage("Save your draft details before publishing.");
        return;
      }
      if (
        !window.confirm(
          "Publish this product now? It becomes public immediately. Its saved picture will attach just after creation.",
        )
      )
        return;
      const result = await publishDraftAction(draft.id, draft.revision);
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      if (result.data.imageError) {
        setDraft((current) => ({
          ...current,
          product_id: result.data.productId,
        }));
        setMessage(result.data.imageError);
        return;
      }
      router.replace(`/admin/products/${result.data.productId}`);
      router.refresh();
    });
  return { draft, form, save, upload, publish, message, pending };
}
