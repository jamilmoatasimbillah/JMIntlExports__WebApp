import { z } from "zod";
import type { ReviewOrder } from "@/shared/types/order-confirmation";

export const refundStates = [
  "not_requested",
  "requested",
  "processing",
  "partially_refunded",
  "refunded",
  "failed",
  "cancelled",
] as const;
export type RefundState = (typeof refundStates)[number];
export const refundUpdateSchema = z.object({
  orderId: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[a-zA-Z0-9_-]+$/),
  revision: z.uuid(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  requestId: z.uuid(),
  state: z.enum(refundStates),
  requestedAmount: z.string().trim().min(1).max(30),
  recordedAmount: z.string().trim().min(1).max(30),
  reference: z.string().trim().max(200),
  reason: z.string().trim().min(1, "Enter a reason for this update.").max(1000),
});
export type RefundUpdate = z.infer<typeof refundUpdateSchema>;
export type RefundCase = {
  revision: string;
  state: RefundState;
  requestedAmount: number | null;
  recordedAmount: number;
  providerRefundBaseline: number;
  reference: string | null;
  reason: string | null;
  updatedAt: string;
};
export type OrderEvent = {
  id: string;
  kind: string;
  source: "provider" | "observation" | "admin" | "system" | "migration";
  occurredAt: string;
  recordedAt: string;
  actor: string | null;
  summary: string;
  details: Record<string, unknown>;
};
export type OrderDetails = {
  environment: "test" | "production" | "mixed";
  id: string;
  displayId: number | null;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string | null;
  currency: string;
  total: number | null;
  paidTotal: number | null;
  providerRefundedTotal: number | null;
  placedAt: string | null;
  importedAt: string;
  observedAt: string | null;
  items: {
    id: string;
    title: string;
    sku: string | null;
    quantity: number;
    unitPrice: number;
    fulfilled: number | null;
    returned: number;
    localStock: number | null;
  }[];
  review: ReviewOrder | null;
  refund: RefundCase;
  events: OrderEvent[];
  timelinePage: number;
  timelineTotal: number;
  refreshError: string;
  customer: null | {
    email: string | null;
    shipping: string[];
    billing: string[];
    phone: string | null;
  };
  breakdown: null | {
    subtotal: number | null;
    discount: number | null;
    tax: number | null;
    shipping: number | null;
  };
};
