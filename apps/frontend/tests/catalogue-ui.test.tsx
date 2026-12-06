import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import type { ReactNode } from "react";

import { AppEnvironmentProvider } from "@/shared/context/AppEnvironmentContext";
import { EnvironmentInput } from "@/features/admin/components/EnvironmentInput";
import { OrderTimeline } from "@/features/admin/components/OrderTimeline";
import { OrderDetailsContent } from "@/features/admin/components/OrderDetailsContent";
import { orderDetailsFixture } from "./fixtures/order-details";
import { RefundSummary } from "@/features/admin/components/RefundSummary";
import { OrderDecisionControls } from "@/features/admin/components/OrderDecisionControls";
import type { ReviewOrder } from "@/shared/types/order-confirmation";
import { VariantHostingerStatus } from "@/features/admin/components/VariantHostingerStatus";
import { CatalogueSyncStatus } from "@/features/admin/components/CatalogueSyncStatus";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { variantPriceRange } from "@/shared/utils/catalogue-price";
import type { StorefrontProduct } from "@/shared/types/storefront";

const { renderToStaticMarkup: render } = createRequire(import.meta.url)(
  "react-dom/server",
) as { renderToStaticMarkup: (node: ReactNode) => string };
const product: StorefrontProduct = {
  id: "local",
  title: "Raisins",
  subtitle: null,
  thumbnail: null,
  type: { value: "physical" },
  is_available: true,
  purchasable: true,
  custom_fields: [],
  variants: [10000, 25000].map((amount, index) => ({
    id: `local-${index}`,
    product_id: "local",
    title: index ? "1kg" : "200g",
    is_available: index === 0,
    manage_inventory: true,
    inventory_quantity: null,
    max_order_quantity: 10000,
    prices: [
      {
        amount,
        sale_amount: null,
        currency_code: "inr",
        currency: { code: "inr", decimal_digits: 2 },
      },
    ],
  })),
};
test("local catalogue card shows a price range and requires explicit variant choice", () => {
  const markup = render(
    <ProductCard
      product={product}
      channelId=""
      returnOrigin=""
      currencyCode="inr"
      checkoutEnabled
      testMode={false}
    />,
  );
  assert.match(markup, /₹100–₹250/);
  assert.match(markup, /Choose a variant/);
  assert.match(
    markup,
    /<select[^>]*><option value="">Choose a variant<\/option>/,
  );
  assert.match(markup, /value="local-1" disabled=""/);
  assert.match(markup, /Select a variant to check availability/);
  assert.match(markup, /disabled=""[^>]*>Choose a variant/);
  assert.doesNotMatch(markup, />Unavailable</);
  assert.match(
    markup,
    /Payment does not guarantee stock or order confirmation/,
  );
  assert.match(
    markup,
    /subject to admin confirmation of stock and delivery after payment/,
  );
  assert.doesNotMatch(markup, /variant_remote|prod_remote/);
});
test("price range never combines different currencies and handles one/absent price", () => {
  assert.equal(variantPriceRange(product.variants, "usd"), null);
  assert.equal(variantPriceRange([product.variants[0]], "inr"), "₹100");
});

test("catalogue synchronization distinguishes local saves, provider review and unsupported category grouping", () => {
  const pending = render(
    <CatalogueSyncStatus
      product={{ automation_state: "pending", automation_error: null }}
      pending
      continueSync={() => {}}
    />,
  );
  assert.match(pending, /Saved locally/);
  assert.match(pending, /disabled=""/);
  assert.match(pending, /Synchronizing…/);
  assert.match(pending, /Category grouping is pending/);
  const review = render(
    <CatalogueSyncStatus
      product={{
        automation_state: "review",
        automation_error: "An image copy could not be confirmed.",
      }}
      pending={false}
      continueSync={() => {}}
    />,
  );
  assert.match(review, /Synchronization needs review/);
  assert.match(review, /role="status"/);
  assert.match(review, /An image copy could not be confirmed/);
  assert.match(review, /Continue synchronization/);
  assert.doesNotMatch(review, /<input/);
  const partial = render(
    <CatalogueSyncStatus
      product={{ automation_state: "partial", automation_error: null }}
      pending={false}
      continueSync={() => {}}
    />,
  );
  assert.match(partial, /Physical products synchronized; category pending/);
});

test("a product without variants does not claim physical products were synchronized", () => {
  const empty = render(
    <CatalogueSyncStatus
      product={{ automation_state: "partial", automation_error: null }}
      variantCount={0}
      pending={false}
      continueSync={() => {}}
    />,
  );
  assert.match(empty, /Product saved; add variants to begin setup/);
  assert.doesNotMatch(empty, /Physical products synchronized/);
});

test("confirmed physical creation is shown separately from unfinished stock setup", () => {
  const base = {
    hostinger_product_id: null,
    checkout_reference_id: null,
    order_review: false,
    sync_state: "unlinked" as const,
    sync_error: "Tracking setup could not be confirmed.",
  };
  const created = render(
    <VariantHostingerStatus
      variant={{
        ...base,
        created_product_id: "prod_confirmed",
        creation_state: "complete",
      }}
    />,
  );
  assert.match(created, /Created — setup incomplete/);
  assert.match(created, /prod_confirmed/);
  assert.match(created, /reuse this existing product/);
  assert.doesNotMatch(created, /Creation pending|Not yet created/);
  const unknown = render(
    <VariantHostingerStatus
      variant={{
        ...base,
        created_product_id: null,
        creation_state: "uncertain",
      }}
    />,
  );
  assert.match(unknown, /Creation outcome needs review/);
  assert.match(unknown, /Not yet confirmed/);
  const unstarted = render(<VariantHostingerStatus variant={base} />);
  assert.match(unstarted, /Setup not started/);
  assert.match(unstarted, /Not yet created/);
});

test("order decision controls enable settled orders and explain unpaid or combined-stock holds", () => {
  const order: ReviewOrder = {
    environment: "production",
    id: "order_example",
    revision: "a".repeat(64),
    importedAt: "2026-11-29T12:00:00.000Z",
    paymentStatus: "not_required",
    paymentReady: true,
    decision: "pending",
    reason: null,
    items: [
      {
        id: "line_example",
        variantId: "variant_example",
        product: "Kaju",
        label: "200g",
        sku: "KAJU001",
        quantity: 20,
        priceMinor: 10000,
        currency: "INR",
        onHand: 50,
        needsReview: false,
      },
    ],
  };
  const ready = render(
    <OrderDecisionControls order={order} busy={false} choose={() => {}} />,
  );
  assert.doesNotMatch(ready, /disabled=""/);
  const unpaid = render(
    <OrderDecisionControls
      order={{ ...order, paymentReady: false }}
      busy={false}
      choose={() => {}}
    />,
  );
  assert.match(unpaid, /disabled=""/);
  assert.match(unpaid, /Hostinger has not confirmed payment settlement/);
  assert.match(unpaid, /aria-describedby=/);
  const shortage = render(
    <OrderDecisionControls
      order={{
        ...order,
        items: [
          { ...order.items[0], quantity: 30 },
          { ...order.items[0], id: "second_line", quantity: 30 },
        ],
      }}
      busy={false}
      choose={() => {}}
    />,
  );
  assert.match(shortage, /Insufficient local stock/);
  assert.match(shortage, /disabled=""[^>]*aria-label="Confirm order/);
  assert.doesNotMatch(shortage, /disabled=""[^>]*aria-label="Reject order/);
});

test("order timeline labels observed/historical events and escapes operator notes", () => {
  const markup = render(
    <OrderTimeline
      currency="INR"
      events={[
        {
          id: "one",
          kind: "refund_progress",
          source: "admin",
          occurredAt: "2026-11-29T10:00:00Z",
          recordedAt: "2026-11-29T10:00:00Z",
          actor: "operator@example.test",
          summary: "Admin updated external refund follow-up.",
          details: {
            reason: "<script>unsafe-note</script>",
            to: "partially_refunded",
            recordedAmount: 10000,
            reference: "bank-ref",
          },
        },
        {
          id: "two",
          kind: "provider_refund_observed",
          source: "observation",
          occurredAt: "2026-11-29T11:00:00Z",
          recordedAt: "2026-11-29T11:00:00Z",
          actor: null,
          summary: "Provider refund changed.",
          details: { refundedTotal: 5000 },
        },
        {
          id: "three",
          kind: "order_imported",
          source: "migration",
          occurredAt: "2026-11-29T09:00:00Z",
          recordedAt: "2026-11-29T12:00:00Z",
          actor: null,
          summary: "Historical import.",
          details: {},
        },
      ]}
    />,
  );
  assert.match(markup, /<ol aria-label="Order event timeline"/);
  assert.match(markup, /Observed from Hostinger/);
  assert.match(markup, /Reconstructed from recorded history/);
  assert.match(markup, /Partial refund recorded/);
  assert.match(markup, /bank-ref/);
  assert.match(markup, /&lt;script&gt;/);
  assert.doesNotMatch(markup, /<script>/);
});

test("refund summary keeps operator-reported progress separate from provider amounts", () => {
  const markup = render(
    <RefundSummary
      details={{
        currency: "INR",
        observedAt: "2026-11-29T10:00:00Z",
        providerRefundedTotal: 0,
        refund: {
          revision: "local-revision",
          state: "refunded",
          requestedAmount: 20000,
          recordedAmount: 20000,
          providerRefundBaseline: 0,
          reference: "external-proof",
          reason: "Recorded externally",
          updatedAt: "2026-11-29T10:00:00Z",
        },
      }}
    />,
  );
  assert.match(markup, /Admin-recorded refunded amount/);
  assert.match(markup, /Hostinger-reported refunded total/);
  assert.match(markup, /INR 200.00/);
  assert.match(markup, /INR 0.00/);
  assert.match(markup, /Operator records do not prove provider settlement/);
});

test("order layout hides idle refunds and prioritizes active work without an inline form", () => {
  const props = {
    busy: false,
    refresh: () => {},
    openRefund: () => {},
    page: () => {},
  };
  const normal = render(
    <OrderDetailsContent {...props} details={orderDetailsFixture} />,
  );
  assert.doesNotMatch(
    normal,
    /Refund follow-up|Refund history|<form|<textarea/,
  );
  assert.match(normal, /Order actions/);
  assert.match(normal, /Start refund follow-up/);
  assert.ok(
    normal.indexOf("Payment</h2>") < normal.indexOf("Customer &amp; delivery"),
  );
  assert.ok(
    normal.indexOf("Customer &amp; delivery") <
      normal.indexOf("Order timeline</h2>"),
  );
  const active = {
    ...orderDetailsFixture,
    review: { ...orderDetailsFixture.review!, decision: "rejected" as const },
    fulfillmentStatus: "fulfilled",
    refund: {
      ...orderDetailsFixture.refund,
      state: "requested" as const,
      requestedAmount: 200000,
    },
  };
  const requested = render(<OrderDetailsContent {...props} details={active} />);
  assert.match(requested, /Refund needs attention/);
  assert.match(requested, /Rejected in this app; Hostinger reports/);
  assert.match(requested, /Update refund progress/);
  assert.doesNotMatch(requested, /<form|<textarea/);
  assert.ok(
    requested.indexOf("Refund needs attention") <
      requested.indexOf("Order items"),
  );
  const finished = render(
    <OrderDetailsContent
      {...props}
      details={{
        ...active,
        refund: { ...active.refund, state: "refunded", recordedAmount: 200000 },
      }}
    />,
  );
  assert.match(finished, /<summary[^>]*id="refund-history"/);
  assert.match(finished, /Refund history/);
  assert.match(finished, /Review amounts/);
  assert.doesNotMatch(
    finished,
    /Update refund progress|Request additional refund/,
  );
  const cached = render(
    <OrderDetailsContent
      {...props}
      details={{ ...active, refreshError: "Provider offline", customer: null }}
    />,
  );
  assert.match(cached, /Cached details/);
  assert.match(cached, /Provider offline/);
  assert.doesNotMatch(cached, /Update refund progress|fixture@example.test/);
});


test("runtime test banner and fixed prefixes are visible only in test mode", () => {
  const testing = render(
    <AppEnvironmentProvider environment="test">
      <label>Product name<EnvironmentInput defaultValue="Nuts" /></label>
      <label>SKU<EnvironmentInput kind="sku" defaultValue="NUTS" /></label>
    </AppEnvironmentProvider>,
  );
  assert.match(testing, /TEST APP/);
  assert.match(testing, /Checkout can still charge real money/);
  assert.match(testing, /Permanent test prefix/);
  assert.match(testing, /\[TEST\]/);
  assert.match(testing, /TEST-/);
  assert.match(testing, /value="Nuts"/);
  assert.match(testing, /maxLength="25"|maxlength="25"/);
  const production = render(<AppEnvironmentProvider environment="production"><EnvironmentInput defaultValue="Nuts" /></AppEnvironmentProvider>);
  assert.doesNotMatch(production, /TEST APP|Permanent test prefix/);
  const productionSku = render(<AppEnvironmentProvider environment="production"><EnvironmentInput kind="sku" /></AppEnvironmentProvider>);
  assert.match(productionSku, /maxLength="30"|maxlength="30"/);
});

test("mixed order details show a review hold and cannot offer refund edits", () => {
  const markup = render(<OrderDetailsContent details={{ ...orderDetailsFixture, environment: "mixed" }} busy={false} refresh={() => {}} openRefund={() => {}} page={() => {}} />);
  assert.match(markup, /\[MIXED\]/);
  assert.match(markup, /refund edits are blocked/);
  assert.doesNotMatch(markup, /Start refund follow-up/);
});
