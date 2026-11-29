import "server-only";

import { randomUUID } from "node:crypto";

import { getPostgresPool } from "@/shared/database/postgres";
import { AdminError } from "@/shared/utils/admin-error";

export interface DraftPicture {
  id: string;
  image_type: string;
  position: number;
  is_primary: boolean;
  state: "ready" | "uploading" | "uncertain" | "attached";
  has_bytes: boolean;
}
export interface ProductDraft {
  id: string;
  name: string;
  description: string;
  price: string;
  currency: string;
  revision: string;
  product_id: string | null;
  publication_started: boolean;
  has_image: boolean;
  image_attached: boolean;
  images: DraftPicture[];
}
const columns = `d.id,d.name,d.description,d.price,d.currency,d.revision,
 COALESCE(d.product_id,(SELECT r.product_id FROM admin_product_creations r WHERE r.request_id=d.id AND r.state='complete')) AS product_id,
 EXISTS(SELECT 1 FROM admin_product_creations r WHERE r.request_id=d.id) AS publication_started,
 EXISTS(SELECT 1 FROM draft_product_images i WHERE i.draft_id=d.id AND i.image_bytes IS NOT NULL) AS has_image,
 NOT EXISTS(SELECT 1 FROM draft_product_images i WHERE i.draft_id=d.id AND i.state <> 'attached') AS image_attached,
 COALESCE((SELECT json_agg(json_build_object('id',i.id,'image_type',i.image_type,'position',i.position,'is_primary',i.is_primary,'state',i.state,'has_bytes',i.image_bytes IS NOT NULL) ORDER BY i.position) FROM draft_product_images i WHERE i.draft_id=d.id),'[]') AS images`;

export async function getDraft(id: string): Promise<ProductDraft> {
  const result = await getPostgresPool().query<ProductDraft>(
    `SELECT ${columns} FROM product_drafts d WHERE d.id=$1`,
    [id],
  );
  if (!result.rows[0]) throw new AdminError("Draft not found.");
  return result.rows[0];
}

export async function listDrafts() {
  return (
    await getPostgresPool().query<ProductDraft>(
      `SELECT ${columns} FROM product_drafts d WHERE d.product_id IS NULL OR EXISTS(SELECT 1 FROM draft_product_images i WHERE i.draft_id=d.id AND i.state <> 'attached') ORDER BY d.updated_at DESC`,
    )
  ).rows;
}

export async function saveDraft(
  id: string,
  expected: string | null,
  values: {
    name: string;
    description: string;
    price: string;
    currency: string;
  },
) {
  const client = await getPostgresPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
      id,
    ]);
    const receipt = await client.query(
      "SELECT 1 FROM admin_product_creations WHERE request_id=$1",
      [id],
    );
    if (receipt.rowCount)
      throw new AdminError(
        "Publication has started. Reload and review the product before editing.",
      );
    if (expected) {
      const changed = await client.query(
        "UPDATE product_drafts SET name=$1,description=$2,price=$3,currency=$4,revision=$5,updated_at=now() WHERE id=$6 AND revision=$7 AND product_id IS NULL",
        [
          values.name,
          values.description,
          values.price,
          values.currency,
          randomUUID(),
          id,
          expected,
        ],
      );
      if (!changed.rowCount)
        throw new AdminError("Draft changed. Reload before saving.");
    } else {
      await client.query(
        "INSERT INTO product_drafts(id,name,description,price,currency,revision) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO NOTHING",
        [
          id,
          values.name,
          values.description,
          values.price,
          values.currency,
          randomUUID(),
        ],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  return getDraft(id);
}

async function editPictures(
  id: string,
  expected: string,
  work: (client: import("pg").PoolClient) => Promise<void>,
) {
  const client = await getPostgresPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
      id,
    ]);
    if (
      (
        await client.query(
          "SELECT 1 FROM admin_product_creations WHERE request_id=$1",
          [id],
        )
      ).rowCount
    )
      throw new AdminError(
        "Publication has started. Use the published product to upload another image.",
      );
    const draft = await client.query(
      "SELECT 1 FROM product_drafts WHERE id=$1 AND revision=$2 AND product_id IS NULL FOR UPDATE",
      [id, expected],
    );
    if (!draft.rowCount)
      throw new AdminError("Draft changed. Reload before changing pictures.");
    await work(client);
    await client.query(
      "UPDATE product_drafts SET revision=$1,updated_at=now() WHERE id=$2",
      [randomUUID(), id],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  return getDraft(id);
}

export async function saveDraftImage(
  id: string,
  expected: string,
  bytes: Uint8Array,
  type: string,
) {
  return editPictures(id, expected, async (client) => {
    const images = await client.query<{ count: number; position: number }>(
      "SELECT count(*)::int AS count,COALESCE(max(position),-1)+1 AS position FROM draft_product_images WHERE draft_id=$1",
      [id],
    );
    const current = images.rows[0];
    if (current.count >= 10)
      throw new AdminError(
        "A draft can have up to 10 pictures. Remove a draft picture before adding another.",
      );
    await client.query(
      "INSERT INTO draft_product_images(id,draft_id,image_bytes,image_type,position,is_primary) VALUES($1,$2,$3,$4,$5,$6)",
      [
        randomUUID(),
        id,
        Buffer.from(bytes),
        type,
        current.position,
        current.count === 0,
      ],
    );
  });
}

export async function setDraftPrimary(
  id: string,
  expected: string,
  imageId: string,
) {
  return editPictures(id, expected, async (client) => {
    if (
      !(
        await client.query(
          "SELECT 1 FROM draft_product_images WHERE id=$1 AND draft_id=$2",
          [imageId, id],
        )
      ).rowCount
    )
      throw new AdminError("Draft picture not found.");
    await client.query(
      "UPDATE draft_product_images SET is_primary=false WHERE draft_id=$1",
      [id],
    );
    await client.query(
      "UPDATE draft_product_images SET is_primary=true WHERE id=$1 AND draft_id=$2",
      [imageId, id],
    );
  });
}

export async function removeDraftPicture(
  id: string,
  expected: string,
  imageId: string,
) {
  return editPictures(id, expected, async (client) => {
    const removed = await client.query<{ is_primary: boolean }>(
      "DELETE FROM draft_product_images WHERE id=$1 AND draft_id=$2 RETURNING is_primary",
      [imageId, id],
    );
    if (!removed.rowCount) throw new AdminError("Draft picture not found.");
    if (removed.rows[0].is_primary)
      await client.query(
        "UPDATE draft_product_images SET is_primary=true WHERE id=(SELECT id FROM draft_product_images WHERE draft_id=$1 ORDER BY position LIMIT 1)",
        [id],
      );
  });
}

export async function draftImage(id: string, imageId?: string) {
  return (
    await getPostgresPool().query<{
      image_bytes: Buffer | null;
      image_type: string;
    }>(
      "SELECT image_bytes,image_type FROM draft_product_images WHERE draft_id=$1 AND ($2::uuid IS NULL OR id=$2) ORDER BY is_primary DESC,position LIMIT 1",
      [id, imageId ?? null],
    )
  ).rows[0];
}

export type DraftSummary = {
  id: string;
  name: string;
  price: string;
  currency: string;
  state: "private" | "review" | "live";
  pictures: number;
  attached: number;
};

export async function listDraftSummaries(input: {
  q: string;
  state: string;
  page: number;
}) {
  const pool = getPostgresPool();
  const source = `WITH summaries AS (
    SELECT d.id,d.name,d.price,d.currency,d.updated_at,
      CASE WHEN COALESCE(d.product_id,r.product_id) IS NOT NULL THEN 'live'
           WHEN r.request_id IS NOT NULL THEN 'review' ELSE 'private' END AS state,
      (SELECT count(*)::int FROM draft_product_images i WHERE i.draft_id=d.id) AS pictures,
      (SELECT count(*)::int FROM draft_product_images i WHERE i.draft_id=d.id AND i.state='attached') AS attached
    FROM product_drafts d LEFT JOIN admin_product_creations r ON r.request_id=d.id
    WHERE d.product_id IS NULL OR EXISTS(SELECT 1 FROM draft_product_images i WHERE i.draft_id=d.id AND i.state <> 'attached')
  ), filtered AS (SELECT * FROM summaries WHERE position(lower($1) in lower(name)) > 0 AND ($2='all' OR state=$2))`;
  // One statement keeps count and rows on the same database snapshot.
  const result = await pool.query<{ total: number; data: DraftSummary[] }>(
    `${source} SELECT (SELECT count(*)::int FROM filtered) AS total,
     COALESCE((SELECT json_agg(row_to_json(p)) FROM (
       SELECT id,name,price,currency,state,pictures,attached FROM filtered ORDER BY updated_at DESC,id
       LIMIT 25 OFFSET (LEAST($3::int,GREATEST(1,CEIL((SELECT count(*) FROM filtered)/25.0)::int))-1)*25
     ) p),'[]') AS data`,
    [input.q, input.state, input.page],
  );
  const { total, data } = result.rows[0];
  return {
    data,
    meta: {
      total,
      per_page: 25,
      current_page: Math.min(input.page, Math.max(1, Math.ceil(total / 25))),
    },
  };
}
