"use client";

import { baseTestName } from "@/shared/utils/app-environment";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  loginSchema,
  categorySchema,
  createProductSchema,
  productInputSchema,
  variantInputSchema,
  type LoginValues,
  type CategoryValues,
  type Category,
  type AdminProduct,
  type ProductValues,
  type VariantValues,
  type AdminVariant,
} from "@/shared/types/admin";
import type { PictureBatchResult } from "@/features/admin/image-useLogic";
import { useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";
import { validateImageSelection } from "@/shared/utils/product-image";
import { usePicturePreview } from "@/features/admin/image-useLogic";
import { displayUnits, toMinorUnits } from "@/shared/utils/admin-catalogue";
import {
  loginAction,
  logoutAction,
  saveCategoryAction,
  deleteCategoryAction,
  productAction,
  createProductAction,
  updateProductAction,
  updateVariantAction,
  assignCategoriesAction,
  uploadProductImageAction,
  uploadDraftImageAction,
} from "@/features/admin/actions";

export function useLoginLogic() {
  const router = useRouter();
  const [error, setError] = useState("");
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const submit = form.handleSubmit(async (values) => {
    setError("");

    try {
      const result = await loginAction(values);

      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.replace("/admin/products");
      router.refresh();
    } catch {
      setError("Sign-in could not be completed. Please try again.");
    }
  });

  return { form, submit, error };
}

export function useLogoutLogic() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);

    try {
      const result = await logoutAction();

      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.replace("/admin/login");
      router.refresh();
    } catch {
      setError("Sign-out failed. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return { logout, pending, error };
}

export function useCategoryLogic(initial: Category[]) {
  const [categories, setCategories] = useState(initial);
  const [editing, setEditing] = useState<string>();
  const [message, setMessage] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [saveCount, setSaveCount] = useState(0);
  const form = useForm<CategoryValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: "", slug: "" },
  });
  const submit = form.handleSubmit(async (values) => {
    setMessage("");

    try {
      const result = await saveCategoryAction(editing, values);

      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setCategories(result.data);
      setEditing(undefined);
      form.reset({ name: "", slug: "" });
      setMessage("Category saved.");
      setSaveCount((value) => value + 1);
    } catch {
      setMessage("Category could not be saved. Please retry.");
    }
  });

  async function remove(category: Category) {
    if (
      !window.confirm(
        `Delete “${category.name}”? Products will be kept; category assignments will be removed.`,
      )
    )
      return;
    setDeleting(true);

    try {
      const result = await deleteCategoryAction(category.id);

      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setCategories(result.data);
      if (editing === category.id) {
        setEditing(undefined);
        form.reset({ name: "", slug: "" });
      }
      setMessage("Category deleted. Products were kept.");
    } catch {
      setMessage("Category could not be deleted.");
    } finally {
      setDeleting(false);
    }
  }

  function edit(category?: Category) {
    setEditing(category?.id);
    form.reset({ name: baseTestName(category?.name ?? ""), slug: category?.slug ?? "" });
  }

  return {
    categories,
    saveCount,
    editing,
    message,
    form,
    submit,
    remove,
    edit,
    pending: deleting || form.formState.isSubmitting,
  };
}

export function useCreateLogic(requestId: string) {
  const router = useRouter();
  const picture = usePicturePreview();
  const [message, setMessage] = useState("");
  const [createdId, setCreatedId] = useState("");
  const form = useForm({
    resolver: zodResolver(
      createProductSchema.extend({ picture: z.custom<FileList>().optional() }),
    ),
    defaultValues: {
      name: "",
      description: "",
      price: "",
      requestId,
      picture: undefined,
    },
  });
  const submit = form.handleSubmit(async (values) => {
    setMessage("");
    const files = Array.from(values.picture ?? []);
    if (files.length) {
      try {
        validateImageSelection(files);
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : "Choose a valid picture.",
        );
        return;
      }
    }
    try {
      const { picture: _picture, ...details } = values;
      void _picture;
      const result = await createProductAction(details);
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setCreatedId(result.data.id);
      let latest = result.data;
      for (const file of files) {
        const data = new FormData();
        data.set("picture", file);
        const upload = await uploadDraftImageAction(
          result.data.id,
          latest.revision,
          data,
        );
        if (!upload.ok) {
          setMessage(
            `Draft saved with ${latest.images.length} pictures. Another picture could not be saved. ${upload.error} Open the saved draft to review the remaining uploads.`,
          );
          return;
        }
        latest = upload.data;
      }
      router.replace(`/admin/drafts/${result.data.id}`);
    } catch {
      setMessage(
        "Draft or picture save could not be confirmed. Open the draft to review before retrying.",
      );
      setCreatedId(requestId);
    }
  });
  return { form, submit, message, createdId, ...picture };
}

export function useEditorLogic(
  initial: {
    product: AdminProduct;
    revision: string;
    stock?: {
      variantId: string;
      quantity: number | null;
      checkedAt: string | null;
      stale: boolean;
    }[];
  },
  categories: Category[],
) {
  const [snapshot, setSnapshot] = useState(initial);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [replaceDescription, setReplaceDescription] = useState(false);
  const form = useForm<ProductValues>({
    resolver: zodResolver(productInputSchema),
    defaultValues: {
      name: baseTestName(initial.product.title),
      description: "",
      status: initial.product.status,
    },
  });
  const categoryForm = useForm<{ ids: string[] }>({
    defaultValues: {
      ids: categories
        .filter((category) => category.product_ids.includes(initial.product.id))
        .map((category) => category.id),
    },
  });

  async function run(work: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setMessage("");

    try {
      await work();
    } catch {
      setMessage(
        "The save could not be confirmed. Reload this product before retrying.",
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  const submit = (event?: React.BaseSyntheticEvent) =>
    form.handleSubmit((values) =>
      run(async () => {
        if (
          values.status === "archived" &&
          snapshot.product.status !== "archived" &&
          !window.confirm(
            "Archive this product? It will no longer be available to buy.",
          )
        )
          return;
        const result = await updateProductAction(
          snapshot.product.id,
          snapshot.revision,
          values,
          replaceDescription,
        );

        if (!result.ok) {
          setMessage(result.error);
          return;
        }
        setSnapshot(result.data);
        form.reset({
          name: baseTestName(result.data.product.title),
          status: result.data.product.status,
          description: "",
        });
        setReplaceDescription(false);
        setMessage(
          "Product details saved. Category assignments are saved separately.",
        );
      }),
    )(event);
  useUnsavedChanges(form.formState.isDirty || categoryForm.formState.isDirty);

  const saveCategories = (event?: React.BaseSyntheticEvent) =>
    categoryForm.handleSubmit((values) =>
      run(async () => {
        const result = await assignCategoriesAction(
          snapshot.product.id,
          values.ids,
        );

        if (result.ok) categoryForm.reset(values);
        setMessage(result.ok ? "Category assignments saved." : result.error);
      }),
    )(event);
  const reload = () =>
    run(async () => {
      if (
        (form.formState.isDirty || categoryForm.formState.isDirty) &&
        !window.confirm("Reload and discard unsaved changes?")
      )
        return;
      const result = await productAction(snapshot.product.id);

      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setSnapshot(result.data);
      form.reset({
        name: baseTestName(result.data.product.title),
        status: result.data.product.status,
        description: "",
      });
      setReplaceDescription(false);
      setMessage("Latest product values loaded.");
    });
  const saveVariant = async (values: VariantValues) => {
    let saved = false;
    await run(async () => {
      const result = await updateVariantAction(
        snapshot.product.id,
        snapshot.revision,
        values,
      );

      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setSnapshot(result.data);
      setMessage(
        result.data.stockWarning ||
          "Variant price and stock saved and refreshed.",
      );
      saved = true;
    });
    return saved;
  };

  async function uploadPicture(
    files: File[],
    primary: boolean,
  ): Promise<PictureBatchResult> {
    const outcome: PictureBatchResult = { completed: 0 };
    await run(async () => {
      for (const [index, file] of files.entries()) {
        const data = new FormData();
        data.set("picture", file);
        data.set("primary", String(primary && index === 0));
        try {
          const result = await uploadProductImageAction(
            snapshot.product.id,
            data,
          );
          if (!result.ok) {
            setMessage(
              `${outcome.completed} pictures uploaded. ${result.error}`,
            );
            outcome.needsReview = result.requiresReview;
            return;
          }
          setSnapshot(result.data);
          outcome.completed++;
        } catch {
          outcome.needsReview = true;
          setMessage(
            "Upload response was lost. Reload and review pictures before retrying.",
          );
          return;
        }
      }
      setMessage(`${outcome.completed} pictures uploaded. Gallery refreshed.`);
    });
    return outcome;
  }

  return {
    snapshot,
    clearMessage: () => setMessage(""),
    form,
    categoryForm,
    replaceDescription,
    setReplaceDescription,
    message,
    pending,
    submit,
    saveCategories,
    reload,
    saveVariant,
    uploadPicture,
  };
}

export function useVariantLogic(
  variant: AdminVariant,
  save: (values: VariantValues) => Promise<void>,
) {
  const defaults = useCallback(
    () => ({
      id: variant.id,
      inventoryQuantity:
        variant.inventory_quantity !== null && variant.inventory_quantity >= 0
          ? String(variant.inventory_quantity)
          : "",
      manageInventory: variant.manage_inventory,
      prices: variant.prices.map((price) => ({
        currency: price.currency_code.toUpperCase(),
        amount: displayUnits(price.amount, price.currency_code),
        sale:
          price.sale_amount === null
            ? ""
            : displayUnits(price.sale_amount, price.currency_code),
      })),
    }),
    [variant],
  );
  const form = useForm<VariantValues>({
    resolver: zodResolver(
      variantInputSchema.superRefine((values, context) => {
        for (const [index, price] of values.prices.entries()) {
          for (const field of ["amount", "sale"] as const) {
            if (field === "sale" && price.sale === "") continue;
            try {
              toMinorUnits(price[field], price.currency);
            } catch {
              context.addIssue({
                code: "custom",
                path: ["prices", index, field],
                message: "Enter a valid price with this currency's precision.",
              });
            }
          }
        }
        if (Number(values.inventoryQuantity) > 2147483647)
          context.addIssue({
            code: "custom",
            path: ["inventoryQuantity"],
            message: "Stock quantity is too large.",
          });
      }),
    ),
    defaultValues: defaults(),
  });

  useEffect(() => {
    form.reset(defaults());
  }, [defaults, form]);

  return { form, submit: form.handleSubmit(save) };
}
