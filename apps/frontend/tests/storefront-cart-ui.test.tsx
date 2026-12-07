import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import type { ReactNode } from "react";

import { CartProvider } from "@/shared/controllers/cart.controller";
import { ProductDetails } from "@/features/product-details/ProductDetails";
import { Cart } from "@/features/cart/Cart";
import { HomeHero } from "@/features/catalog/components/HomeHero";
import type { StorefrontProduct } from "@/shared/types/storefront";

const { renderToStaticMarkup: render } = createRequire(import.meta.url)(
  "react-dom/server",
) as { renderToStaticMarkup: (node: ReactNode) => string };
const product: StorefrontProduct = {
  id: "00000000-0000-4000-8000-000000000001",
  title: "Raisins",
  subtitle: "A <script>safe</script> description",
  thumbnail: null,
  type: { value: "physical" },
  is_available: true,
  purchasable: true,
  custom_fields: [],
  variants: ["250g", "500g"].map((title, index) => ({
    id: `00000000-0000-4000-8000-00000000000${index + 2}`,
    product_id: "product",
    title,
    is_available: index === 0,
    manage_inventory: true,
    inventory_quantity: null,
    prices: [
      {
        amount: (index + 1) * 10000,
        sale_amount: null,
        currency_code: "inr",
        currency: { code: "INR", decimal_digits: 2 },
      },
    ],
  })),
};

test("details show independently labeled variant quantities and escape descriptions", () => {
  const markup = render(
    <CartProvider>
      <ProductDetails product={product} />
    </CartProvider>,
  );
  assert.match(markup, /250g quantity/);
  assert.match(markup, /500g quantity/);
  assert.match(markup, /min="0"/);
  assert.match(markup, /Currently unavailable/);
  assert.match(markup, /&lt;script&gt;safe&lt;\/script&gt;/);
  assert.match(markup, /Loading your cart/);
  assert.doesNotMatch(markup, /Buy now|<script>safe/);
});

test("cart initially announces restoration instead of flashing an empty cart", () => {
  const markup = render(
    <CartProvider>
      <Cart />
    </CartProvider>,
  );
  assert.match(markup, /Restoring your cart/);
  assert.doesNotMatch(markup, /Your next order starts here/);
});

test("homepage uses both generated illustrative assets and India produce copy", () => {
  const markup = render(<HomeHero />);
  assert.match(markup, /india-harvest-hero/);
  assert.match(markup, /india-produce/);
  assert.match(markup, /Rooted in India/);
  assert.match(markup, /Dry fruits, potatoes, onions/);
});
