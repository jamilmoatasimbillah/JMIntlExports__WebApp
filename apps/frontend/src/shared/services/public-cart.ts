import "server-only";

import { cartReviewInputSchema } from "@/shared/types/cart";
import { reviewCart } from "@/shared/services/cart";
import {
  commerceRateLimit,
  validCheckoutOrigin,
} from "@/shared/services/public-commerce";

export const publicCartDependencies = {
  review: reviewCart,
  rateLimit: commerceRateLimit,
};
const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export async function cartReviewResponse(request: Request) {
  try {
    if (!validCheckoutOrigin(request))
      return Response.json(
        { error: "Reload the store before trying again." },
        { status: 403, headers },
      );
    const body = await request.text();
    if (body.length > 16384)
      return Response.json(
        { error: "Cart too large." },
        { status: 413, headers },
      );
    const input = cartReviewInputSchema.safeParse(JSON.parse(body));
    if (!input.success)
      return Response.json(
        { error: "Choose valid variants and quantities." },
        { status: 400, headers },
      );
    if (!(await publicCartDependencies.rateLimit("availability")))
      return Response.json(
        { error: "Please wait before trying again." },
        { status: 429, headers },
      );
    return Response.json(
      await publicCartDependencies.review(
        input.data.items,
        input.data.checkAvailability,
      ),
      { headers },
    );
  } catch {
    return Response.json(
      {
        error:
          "Your cart could not be checked. Your selections are kept; please retry.",
      },
      { status: 503, headers },
    );
  }
}
