import "server-only";

import { createHash } from "node:crypto";

import { environmentSku, maxSkuLength } from "@/shared/utils/app-environment";
import { assertEnvironment } from "@/shared/config/app-environment";

import type { Pool } from "@/shared/database/mysql";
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
  api: Pick<AdminCatalogueApi, "create" | "uploadImage"> & Partial<Pick<AdminCatalogueApi, "product" | "updateVariant">>,
  id: string,
  expected: string,
  accountId: string,
) {
  const client = await pool.connect();
  let locked = false;

  try {
    locked = (
      await client.query<{ locked: boolean }>(
        "SELECT GET_LOCK(SHA2(CONCAT('jm:0:', $1),256),0) AS locked",
        [id],
      )
    ).rows[0].locked;
    if (!locked)
      throw new AdminError(
        "This draft is being saved or published. Wait and reload before trying again.",
      );
    const found = await client.query<{
      is_test: boolean;
      name: string;
      description: string;
      price: string;
      currency: string;
      revision: string;
      product_id: string | null;
    }>("SELECT * FROM product_drafts WHERE id=$1", [id]);
    const draft = found.rows[0];
    if (!draft) throw new AdminError("Draft not found.");
    assertEnvironment(draft.is_test);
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

    if (draft.is_test) {
      if (!api.product || !api.updateVariant) throw new AdminError("The test product is created, but its SKU setup needs review.");
      const remote = await api.product(productId);
      for (const variant of remote.variants) {
        const fallback = variant.id.length <= maxSkuLength - 5
          ? variant.id
          : `DF-${createHash("sha256").update(variant.id).digest("base64url").slice(0, 22)}`;
        const sku = environmentSku(variant.sku || fallback, true);
        if (variant.sku !== sku) await api.updateVariant(productId, { variant_id: variant.id, sku });
      }
    }

    const pictures = await client.query<{
      id: string;
      image_type: string;
      is_primary: boolean;
      state: string;
    }>(
      "SELECT id,image_type,is_primary,state FROM draft_product_images WHERE draft_id=$1 ORDER BY is_primary DESC,position",
      [id],
    );
    for (const picture of pictures.rows) {
      if (picture.state === "attached") continue;
      if (["uncertain", "uploading"].includes(picture.state))
        return {
          productId,
          imageError:
            "The product is published, but a picture attachment needs review. Open the published product and review its gallery before another upload.",
        };
      const stored = await client.query<{ image_bytes: Buffer | null }>(
        "SELECT image_bytes FROM draft_product_images WHERE id=$1",
        [picture.id],
      );
      if (!stored.rows[0]?.image_bytes)
        throw new AdminError(
          "Draft picture data is unavailable. Review the published product.",
        );
      await client.query(
        "UPDATE draft_product_images SET state='uploading' WHERE id=$1",
        [picture.id],
      );
      try {
        const type = z
          .enum(["image/jpeg", "image/png", "image/gif", "image/webp"])
          .parse(picture.image_type);
        await api.uploadImage(
          productId,
          new File(
            [new Uint8Array(stored.rows[0].image_bytes)],
            "product-image",
            { type },
          ),
          picture.is_primary,
        );
      } catch (error) {
        await client.query(
          "UPDATE draft_product_images SET state=$1 WHERE id=$2",
          [
            error instanceof ImageAttachUncertainError ? "uncertain" : "ready",
            picture.id,
          ],
        );
        return {
          productId,
          imageError:
            error instanceof ImageAttachUncertainError
              ? error.message
              : "The product is published, but some pictures were not attached. Retry here to finish only the remaining pictures.",
        };
      }
      await client.query(
        "UPDATE draft_product_images SET state='attached',image_bytes=NULL WHERE id=$1",
        [picture.id],
      );
      const pending = await client.query<{ count: number }>(
        "SELECT count(*) AS count FROM draft_product_images WHERE draft_id=$1 AND state <> 'attached'",
        [id],
      );
      // One picture per action keeps each upload within the host request timeout.
      return { productId, remainingPictures: pending.rows[0].count };
    }

    return { productId, remainingPictures: 0 };
  } finally {
    // A session lock spans provider requests; release it before returning the pooled connection.
    try {
      if (locked)
        await client.query(
          "SELECT RELEASE_LOCK(SHA2(CONCAT('jm:0:', $1),256))",
          [id],
        );
    } catch (error) {
      client.release(true);
      throw error;
    }
    client.release();
  }
}
