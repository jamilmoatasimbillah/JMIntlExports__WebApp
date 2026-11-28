import "server-only";

import type { Pool } from "pg";
import { z } from "zod";

import type { AdminCatalogueApi } from "@/shared/api/admin-catalogue.api";
import { toMinorUnits } from "@/shared/utils/admin-catalogue";
import { createProductSchema } from "@/shared/types/admin";
import {
  AdminError,
  ImageAttachUncertainError,
} from "@/shared/utils/admin-error";

export async function publishDraft(
  pool: Pool,
  api: Pick<AdminCatalogueApi, "create" | "uploadImage">,
  id: string,
  expected: string,
  accountId: string,
) {
  const client = await pool.connect();
  let locked = false;

  try {
    locked = (
      await client.query<{ locked: boolean }>(
        "SELECT pg_try_advisory_lock(hashtextextended($1,0)) AS locked",
        [id],
      )
    ).rows[0].locked;
    if (!locked)
      throw new AdminError(
        "This draft is being saved or published. Wait and reload before trying again.",
      );
    const found = await client.query<{
      name: string;
      description: string;
      price: string;
      currency: string;
      revision: string;
      product_id: string | null;
      image_bytes: Buffer | null;
      image_type: string | null;
      image_attached: boolean;
      image_state: string;
    }>("SELECT * FROM product_drafts WHERE id=$1", [id]);
    const draft = found.rows[0];
    if (!draft) throw new AdminError("Draft not found.");
    let productId = draft.product_id;

    if (!productId) {
      if (draft.revision !== expected)
        throw new AdminError("Draft changed. Reload before publishing.");
      const receipt = await client.query<{
        state: string;
        product_id: string | null;
      }>(
        "SELECT state,product_id FROM admin_product_creations WHERE request_id=$1",
        [id],
      );
      const record = receipt.rows[0];

      if (record) {
        if (record.state !== "complete" || !record.product_id)
          throw new AdminError(
            "Publication may already have reached Hostinger. Check the product list and reconcile this draft before attempting another publication.",
          );
        productId = record.product_id;
        await client.query(
          "UPDATE product_drafts SET product_id=$1 WHERE id=$2",
          [productId, id],
        );
      } else {
        const values = createProductSchema.parse({ ...draft, requestId: id });
        const price = toMinorUnits(values.price, draft.currency);
        if (price <= 0)
          throw new AdminError("The initial price must be greater than zero.");
        await client.query(
          "INSERT INTO admin_product_creations(request_id,account_id,state) VALUES($1,$2,'pending')",
          [id, accountId],
        );

        try {
          productId = await api.create({
            name: values.name,
            description: values.description,
            price,
            currency: draft.currency,
          });
          await client.query("BEGIN");
          await client.query(
            "UPDATE admin_product_creations SET state='complete',product_id=$1 WHERE request_id=$2",
            [productId, id],
          );
          await client.query(
            "UPDATE product_drafts SET product_id=$1,updated_at=now() WHERE id=$2",
            [productId, id],
          );
          await client.query("COMMIT");
        } catch {
          await client.query("ROLLBACK");
          await client.query(
            "UPDATE admin_product_creations SET state='uncertain' WHERE request_id=$1",
            [id],
          );
          throw new AdminError(
            "Publication could not be confirmed. Check Hostinger and the product list before publishing another copy.",
          );
        }
      }
    }

    if (draft.image_bytes && !draft.image_attached) {
      if (["uncertain", "uploading"].includes(draft.image_state))
        return {
          productId,
          imageError:
            "The product is published, but the picture attachment needs review. Open the published product and check its pictures before uploading again.",
        };
      await client.query(
        "UPDATE product_drafts SET image_state='uploading' WHERE id=$1",
        [id],
      );
      try {
        const type = z
          .enum(["image/jpeg", "image/png", "image/gif", "image/webp"])
          .parse(draft.image_type);
        await api.uploadImage(
          productId,
          new File([new Uint8Array(draft.image_bytes)], "product-image", {
            type,
          }),
          true,
        );
      } catch (error) {
        await client.query(
          "UPDATE product_drafts SET image_state=$1 WHERE id=$2",
          [
            error instanceof ImageAttachUncertainError ? "uncertain" : "ready",
            id,
          ],
        );
        return {
          productId,
          imageError:
            error instanceof ImageAttachUncertainError
              ? error.message
              : "The product is published, but its picture was not attached. Retry the picture upload here; the product will not be created again.",
        };
      }
      await client.query(
        "UPDATE product_drafts SET image_state='attached',image_attached=true,image_bytes=NULL,image_type=NULL,updated_at=now() WHERE id=$1",
        [id],
      );
    }

    return { productId };
  } finally {
    // A session lock spans provider requests; release it before returning the pooled connection.
    try {
      if (locked)
        await client.query(
          "SELECT pg_advisory_unlock(hashtextextended($1,0))",
          [id],
        );
    } catch (error) {
      client.release(true);
      throw error;
    }
    client.release();
  }
}
