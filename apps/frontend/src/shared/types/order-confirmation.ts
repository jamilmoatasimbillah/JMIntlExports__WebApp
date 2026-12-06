export type OrderDecision = "pending" | "confirmed" | "rejected";
export type ReviewOrder = {
  environment: "test" | "production" | "mixed";
  id: string;
  revision: string;
  importedAt: string;
  paymentStatus: string;
  paymentReady: boolean;
  decision: OrderDecision;
  reason: string | null;
  items: {
    id: string;
    variantId: string;
    product: string;
    label: string;
    sku: string;
    quantity: number;
    priceMinor: number;
    currency: string;
    onHand: number;
    needsReview: boolean;
  }[];
};
