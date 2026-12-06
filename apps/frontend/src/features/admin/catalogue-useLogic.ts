"use client";

import { baseTestName } from "@/shared/utils/app-environment";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  catalogueInputSchema,
  type CatalogueProduct,
  type CatalogueInput,
} from "@/shared/types/catalogue";
import type { ActionResult } from "@/shared/types/admin";
import type { PictureBatchResult } from "@/features/admin/image-useLogic";
import { useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";
import {
  saveLocalProductAction,
  localProductAction,
  saveLocalSkuAction,
  adjustLocalStockAction,
  localCategoriesAction,
  localImageAction,
  localManageImageAction,
  linkLocalSkuAction,
  provisionLocalSkuAction,
  syncLocalSkuAction,
  reviewLocalSkuAction,
  reconcileLocalOrdersAction,
  continueCatalogueAutomationAction,
} from "@/features/admin/catalogue-actions";

export function useLocalCatalogue(
  initial: CatalogueProduct | null,
  newId: string,
) {
  const router = useRouter();
  const [product, setProduct] = useState(initial);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const detailsRevision = useRef(initial?.revision ?? null);
  const form = useForm<CatalogueInput>({
    resolver: zodResolver(catalogueInputSchema),
    defaultValues: initial ? { ...initial, name: initial.is_test ? baseTestName(initial.name) : initial.name } : {
      name: "",
      description: "",
      currency: "INR",
      status: "draft",
    },
  });
  const categories = useForm<{ ids: string[] }>({
    defaultValues: { ids: initial?.categoryIds ?? [] },
  });
  useUnsavedChanges(form.formState.isDirty || categories.formState.isDirty);
  async function run(work: () => Promise<ActionResult<CatalogueProduct>>) {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    setMessage("");
    try {
      const result = await work();
      if (!result.ok) {
        setMessage(result.error);
        return false;
      }
      setProduct(result.data);
      if (!form.formState.isDirty) {
        detailsRevision.current = result.data.revision;
        form.reset({ ...result.data, name: result.data.is_test ? baseTestName(result.data.name) : result.data.name });
      }
      setMessage(
        result.data.automation_error
          ? "Saved locally. Review the Hostinger synchronization status below."
          : "Saved.",
      );
      return true;
    } catch {
      setMessage(
        "The save could not be confirmed. Reload before repeating a change.",
      );
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  const save = (event?: React.BaseSyntheticEvent) =>
    form.handleSubmit(async (values) => {
      if (
        values.status === "published" &&
        product?.status !== "published" &&
        !window.confirm(
          "Publish this local catalogue product? Only synchronized, available SKUs can be ordered.",
        )
      )
        return;
      const ok = await run(async () => {
        const result = await saveLocalProductAction(
          product?.id ?? newId,
          detailsRevision.current,
          values,
        );
        if (result.ok) {
          detailsRevision.current = result.data.revision;
          form.reset({ ...result.data, name: result.data.is_test ? baseTestName(result.data.name) : result.data.name });
        }
        return result;
      });
      if (ok && !product) router.replace(`/admin/products/${newId}`);
    })(event);
  const reload = async () => {
    if (
      !product ||
      ((form.formState.isDirty || categories.formState.isDirty) &&
        !window.confirm("Reload and discard unsaved changes?"))
    )
      return;
    const result = await localProductAction(product.id);
    if (result.ok) {
      setProduct(result.data);
      detailsRevision.current = result.data.revision;
      form.reset({ ...result.data, name: result.data.is_test ? baseTestName(result.data.name) : result.data.name });
      categories.reset({ ids: result.data.categoryIds });
      setMessage("Current local catalogue values loaded.");
    } else setMessage(result.error);
  };
  const saveCategories = (event?: React.BaseSyntheticEvent) =>
    categories.handleSubmit(async ({ ids }) => {
      if (product && (await run(() => localCategoriesAction(product.id, ids))))
        categories.reset({ ids });
    })(event);
  const upload = async (files: File[]): Promise<PictureBatchResult> => {
    const outcome = { completed: 0, needsReview: false };
    if (!product) return outcome;
    for (const file of files) {
      const data = new FormData();
      data.set("picture", file);
      if (!(await run(() => localImageAction(product.id, data)))) {
        outcome.needsReview = true;
        return outcome;
      }
      outcome.completed++;
    }
    setMessage(
      `${outcome.completed} catalogue images saved. Review Hostinger image synchronization below.`,
    );
    return outcome;
  };
  const manageImage = async (id: string, operation: "main" | "remove") => {
    if (
      !product ||
      (operation === "remove" &&
        !window.confirm(
          "Remove this catalogue image? The storefront changes immediately. Removed Hostinger image copies require separate review. Variant main-image replacement requires cleanup in Hostinger Store Manager before synchronization.",
        ))
    )
      return;
    await run(() => localManageImageAction(product.id, id, operation));
  };
  return {
    product,
    form,
    categories,
    pending,
    message,
    save,
    reload,
    saveCategories,
    upload,
    manageImage,
    continueSync: (variantId?: string) =>
      product
        ? run(() => continueCatalogueAutomationAction(product.id, variantId))
        : Promise.resolve(false),
    saveSku: (id: string, expected: string | null, values: unknown) =>
      run(() => saveLocalSkuAction(product!.id, id, expected, values)),
    adjust: (id: string, expected: string, values: unknown) =>
      run(() => adjustLocalStockAction(id, expected, values)),
    link: (id: string, expected: string, remoteId: string) =>
      run(() => linkLocalSkuAction(id, expected, remoteId)),
    provision: (id: string, expected: string) =>
      run(() => provisionLocalSkuAction(id, expected)),
    sync: (id: string, expected: string) =>
      run(() => syncLocalSkuAction(id, expected)),
    review: (id: string, expected: string, reason: string) =>
      run(() => reviewLocalSkuAction(id, expected, reason)),
    reconcile: async () => {
      if (!product) return;
      await run(async () => {
        const result = await reconcileLocalOrdersAction();
        if (!result.ok) return result;
        return localProductAction(product.id);
      });
    },
  };
}
