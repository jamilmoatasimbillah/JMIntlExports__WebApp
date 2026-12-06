import { AdminError } from "@/shared/utils/admin-error";

export type AppEnvironment = "test" | "production";
export type OrderEnvironment = AppEnvironment | "mixed";
export const maxSkuLength = 30;

export function parseAppEnvironment(value: string | undefined): AppEnvironment {
  return value === "production" ? "production" : "test";
}

export function hasTestName(value: string) {
  return /^\[test\](?:\s|$)/i.test(value.trim());
}
export function hasTestSku(value: string) {
  return /^TEST-/i.test(value.trim());
}
export function baseTestName(value: string) {
  return value.trim().replace(/^(?:\[test\]\s*)+/i, "");
}
export function baseTestSku(value: string) {
  return value.trim().replace(/^(?:TEST-)+/i, "");
}

export function environmentName(value: string, test: boolean, limit = 200) {
  const name = test ? `[TEST] ${baseTestName(value)}` : value.trim();
  if ((!test && hasTestName(name)) || !baseTestName(name) || [...name].length > limit)
    throw new AdminError(`Enter a name within ${limit} characters including its test marker. Test markers are reserved for test records.`);
  return name;
}
export function environmentSku(value: string, test: boolean) {
  const sku = test ? `TEST-${baseTestSku(value)}` : value.trim();
  if ((!test && hasTestSku(sku)) || !baseTestSku(sku) || [...sku].length > maxSkuLength)
    throw new AdminError("Enter an SKU within 30 characters including its test marker. TEST- is reserved for test records.");
  return sku;
}

// Full order classification is based on durable local mappings. Unknown items
// are held for review, even if their current provider title looks familiar.
export function classifyOrder(
  items: { variant_id: string | null; title?: string | null; sku?: string | null }[],
  mappings: ReadonlyMap<string, boolean>,
): OrderEnvironment {
  const scopes = items.map((item) => {
    const test = item.variant_id ? mappings.get(item.variant_id) : undefined;
    if (test === undefined) return "mixed";
    if (!test && (hasTestName(item.title ?? "") || hasTestSku(item.sku ?? ""))) return "mixed";
    return test ? "test" : "production";
  });
  return scopes.length && scopes.every((scope) => scope === scopes[0]) ? scopes[0] : "mixed";
}
