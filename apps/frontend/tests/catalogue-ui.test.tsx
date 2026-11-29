import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import type { ReactNode } from "react";

import { ProductCard } from "@/features/catalog/components/ProductCard";
import { variantPriceRange } from "@/shared/utils/catalogue-price";
import type { StorefrontProduct } from "@/shared/types/storefront";

const { renderToStaticMarkup: render } = createRequire(import.meta.url)("react-dom/server") as { renderToStaticMarkup: (node: ReactNode) => string };
const product: StorefrontProduct = {
  id: "local", title: "Raisins", subtitle: null, thumbnail: null, type: { value: "physical" }, is_available: true, purchasable: true, custom_fields: [],
  variants: [10000, 25000].map((amount, index) => ({ id: `local-${index}`, product_id: "local", title: index ? "1kg" : "200g", is_available: index === 0, manage_inventory: true, inventory_quantity: null, max_order_quantity: 10000, prices: [{ amount, sale_amount: null, currency_code: "inr", currency: { code: "inr", decimal_digits: 2 } }] })),
};
test("local catalogue card shows a price range and requires explicit variant choice", () => {
  const markup = render(<ProductCard product={product} channelId="" returnOrigin="" currencyCode="inr" checkoutEnabled testMode={false} />);
  assert.match(markup, /₹100–₹250/);
  assert.match(markup, /Choose a variant/);
  assert.match(markup, /<select[^>]*><option value="">Choose a variant<\/option>/);
  assert.match(markup, /value="local-1" disabled=""/);
  assert.match(markup, /Select a variant to check availability/);
  assert.doesNotMatch(markup, /variant_remote|prod_remote/);
});
test("price range never combines different currencies and handles one/absent price", () => {
  assert.equal(variantPriceRange(product.variants, "usd"), null);
  assert.equal(variantPriceRange([product.variants[0]], "inr"), "₹100");
});
