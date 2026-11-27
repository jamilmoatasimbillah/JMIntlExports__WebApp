import { AdminError } from "@/shared/utils/admin-error";
import { z } from "zod";

import {
  variantInputSchema,
  type AdminVariant,
  type VariantValues,
} from "@/shared/types/admin";

export function currencyDigits(code: string): number {
  const currency = code.toUpperCase();

  if (!Intl.supportedValuesOf("currency").includes(currency))
    throw new AdminError("Unsupported currency.");

  return (
    new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2
  );
}

export function toMinorUnits(value: string, code: string): number {
  const digits = currencyDigits(code);
  const match = /^(0|[1-9]\d*)(?:\.(\d+))?$/.exec(value);

  if (!match || (match[2]?.length ?? 0) > digits)
    throw new AdminError(
      "Enter a valid price with the currency's decimal precision.",
    );

  const combined = match[1] + (match[2] ?? "").padEnd(digits, "0");
  const amount = Number(combined);

  if (!Number.isSafeInteger(amount))
    throw new AdminError("Price is too large.");

  return amount;
}

export function displayUnits(amount: number, code: string): string {
  const digits = currencyDigits(code);
  const text = String(amount).padStart(digits + 1, "0");

  return digits ? `${text.slice(0, -digits)}.${text.slice(-digits)}` : text;
}

export function variantPayload(input: VariantValues, current: AdminVariant) {
  const values = variantInputSchema.parse(input);
  const quantity = z
    .number()
    .int()
    .min(0)
    .max(2147483647)
    .parse(Number(values.inventoryQuantity));
  const codes = values.prices.map((price) => price.currency);
  const expected = current.prices.map((price) =>
    price.currency_code.toUpperCase(),
  );

  if (
    new Set(codes).size !== codes.length ||
    codes.length !== expected.length ||
    expected.some((code) => !codes.includes(code))
  ) {
    throw new AdminError(
      "Reload the product before changing its currency prices.",
    );
  }

  return {
    variant_id: current.id,
    inventory_quantity: quantity,
    manage_inventory: values.manageInventory,
    prices: values.prices.map((price) => {
      const amount = toMinorUnits(price.amount, price.currency);
      const sale =
        price.sale === "" ? null : toMinorUnits(price.sale, price.currency);

      if (sale !== null && sale >= amount)
        throw new AdminError(
          "Sale price must be lower than the regular price.",
        );

      return {
        currency: price.currency.toLowerCase(),
        amount,
        sale_amount: sale,
      };
    }),
  };
}
