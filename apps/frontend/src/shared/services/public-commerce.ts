import "server-only";

import { appEnvironment, isTestApp } from "@/shared/config/app-environment";

import { createHash } from "node:crypto";
import { z } from "zod";

import { getMysqlPool } from "@/shared/database/mysql";
import {
  checkoutLocalVariant,
  checkoutLocalCart,
} from "@/shared/services/catalogue-availability";
import {
  checkAvailability,
  StockNotFound,
} from "@/shared/services/stock-availability";
import { stockInputSchema, type Availability } from "@/shared/types/stock";

import { cartCheckoutSchema, type CartCheckout } from "@/shared/types/cart";
import { normalizeCheckout } from "@/shared/utils/cart";
import { reviewCart } from "@/shared/services/cart";

const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers });

export async function commerceRateLimit(scope: "availability" | "checkout") {
  const client = await getMysqlPool().connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO public_request_limits(scope) VALUES($1) ON DUPLICATE KEY UPDATE
      attempts=CASE WHEN window_start < now()-INTERVAL 1 MINUTE THEN 1 ELSE attempts+1 END,
      window_start=CASE WHEN window_start < now()-INTERVAL 1 MINUTE THEN now() ELSE window_start END`,
      [scope],
    );
    const result = await client.query<{ attempts: number }>(
      "SELECT attempts FROM public_request_limits WHERE scope=$1",
      [scope],
    );
    await client.query("COMMIT");
    return result.rows[0].attempts <= (scope === "checkout" ? 20 : 120);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export function validCheckoutOrigin(request: Request) {
  const configured = process.env.ADMIN_ORIGIN?.trim();
  if (!configured) return false;
  const origin = new URL(configured);

  return (
    (process.env.NODE_ENV !== "production" || origin.protocol === "https:") &&
    request.headers.get("origin") === origin.origin
  );
}

// Dependencies permit isolated contract tests without live commerce or database writes.
export const commerceDependencies = {
  availability: checkAvailability,
  rateLimit: commerceRateLimit,
  pool: getMysqlPool,
  checkout: checkoutLocalVariant,
  cartReview: reviewCart,
  cartCheckout: checkoutLocalCart,
};

export async function availabilityResponse(request: Request) {
  let input;
  try {
    input = stockInputSchema.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
  } catch {
    return reply({ error: "Choose a valid option and whole quantity." }, 400);
  }

  try {
    if (!(await commerceDependencies.rateLimit("availability")))
      return reply(
        { error: "Please wait a minute before checking again." },
        429,
      );
    return reply(await commerceDependencies.availability(input));
  } catch (error) {
    if (error instanceof StockNotFound)
      return reply({ error: "This option is unavailable." }, 404);
    return reply(
      {
        variantId: input.variantId,
        productId: null,
        requestedQuantity: input.quantity,
        state: "unknown",
        canOrder: false,
        checkedAt: null,
        stale: true,
      } satisfies Availability,
      503,
    );
  }
}

export async function checkoutResponse(request: Request) {
  try {
    if (!validCheckoutOrigin(request))
      return reply({ error: "Reload the store before trying again." }, 403);
  } catch {
    return reply({ error: "Checkout configuration is unavailable." }, 503);
  }

  let input;
  let cart: CartCheckout | null = null;
  let requestId: string;
  try {
    if (Number(request.headers.get("content-length") ?? 0) > 16384)
      return reply({ error: "Request too large." }, 413);
    const body = await request.text();
    if (body.length > 16384) return reply({ error: "Request too large." }, 413);
    const values = JSON.parse(body);
    cart =
      values && "items" in values
        ? normalizeCheckout(cartCheckoutSchema.parse(values))
        : null;
    input = cart ?? stockInputSchema.parse(values);
    requestId = z.uuid().parse(request.headers.get("idempotency-key"));
  } catch {
    return reply({ error: "Choose a valid option and whole quantity." }, 400);
  }

  const hash = createHash("sha256")
    .update(JSON.stringify({ environment: appEnvironment(), input }))
    .digest("hex");
  let claimed = false;
  let creating = false;
  try {
    if (!(await commerceDependencies.rateLimit("checkout")))
      return reply({ error: "Please wait a minute before trying again." }, 429);
    const pool = commerceDependencies.pool();
    const claim = await pool.query(
      "INSERT INTO checkout_requests(request_id,input_hash,state,is_test) VALUES($1,$2,'pending',$3) ON DUPLICATE KEY UPDATE request_id=request_id",
      [requestId, hash, isTestApp()],
    );
    claimed = !!claim.rowCount;
    if (!claimed) {
      const previous = (
        await pool.query<{
          input_hash: string;
          state: string;
          checkout_url: string | null;
        }>(
          "SELECT input_hash,state,checkout_url FROM checkout_requests WHERE request_id=$1",
          [requestId],
        )
      ).rows[0];
      if (previous?.input_hash !== hash)
        return reply(
          {
            error:
              "This checkout request has different items. Reload before retrying.",
          },
          422,
        );
      if (previous.state === "complete" && previous.checkout_url)
        return reply({ url: previous.checkout_url });
      if (previous.state === "rejected")
        return reply(
          { error: "Availability changed. Check stock before trying again." },
          409,
        );
      return reply(
        {
          error:
            "Checkout may already have opened. Review it before starting another attempt.",
        },
        503,
      );
    }
    if (cart) {
      const review = await commerceDependencies.cartReview(cart.items, true);
      const changed = review.lines.some((line) => {
        const expected = cart!.items.find(
          (item) => item.variantId === line.variantId,
        );
        return (
          !expected ||
          !line.price ||
          expected.amount !== (line.price.sale_amount ?? line.price.amount) ||
          expected.currency !== line.price.currency_code.toUpperCase()
        );
      });
      if (!review.canCheckout || changed) {
        await pool.query(
          "UPDATE checkout_requests SET state='rejected' WHERE request_id=$1",
          [requestId],
        );
        return reply(
          {
            error: changed
              ? "Prices changed. Review your cart before trying again."
              : "Review the unavailable cart items.",
            review,
          },
          409,
        );
      }
    } else {
      const availability = await commerceDependencies.availability(
        stockInputSchema.parse(input),
      );
      if (!availability.canOrder) {
        await pool.query(
          "UPDATE checkout_requests SET state='rejected' WHERE request_id=$1",
          [requestId],
        );
        return reply(
          { error: "This quantity is currently unavailable.", availability },
          409,
        );
      }
    }
    creating = true;
    const url = cart
      ? await commerceDependencies.cartCheckout(cart)
      : await commerceDependencies.checkout(stockInputSchema.parse(input));
    await pool.query(
      "UPDATE checkout_requests SET state='complete',checkout_url=$2 WHERE request_id=$1",
      [requestId, url],
    );
    return reply({ url });
  } catch (error) {
    if (claimed) {
      try {
        await commerceDependencies
          .pool()
          .query("UPDATE checkout_requests SET state=$2 WHERE request_id=$1", [
            requestId,
            creating ? "uncertain" : "rejected",
          ]);
      } catch {
        /* Keep a pending receipt: never repeat an uncertain provider call. */
      }
    }
    if (error instanceof StockNotFound)
      return reply({ error: "This option is no longer available." }, 404);
    return reply(
      {
        error: creating
          ? "Checkout could not be confirmed. Review any open checkout before retrying."
          : "Availability could not be confirmed. Please try again.",
      },
      503,
    );
  }
}
