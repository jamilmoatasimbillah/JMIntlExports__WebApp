import "server-only";

import { isTestApp, assertEnvironment } from "@/shared/config/app-environment";
import { environmentName } from "@/shared/utils/app-environment";

import { randomUUID } from "node:crypto";

import { getMysqlPool } from "@/shared/database/mysql";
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
  is_test: boolean;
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
const columns = `d.id,d.is_test,d.name,d.description,d.price,d.currency,d.revision,
 COALESCE(d.product_id,(SELECT r.product_id FROM admin_product_creations r WHERE r.request_id=d.id AND r.state='complete')) AS product_id,
 EXISTS(SELECT 1 FROM admin_product_creations r WHERE r.request_id=d.id) AS publication_started,
 EXISTS(SELECT 1 FROM draft_product_images i WHERE i.draft_id=d.id AND i.image_bytes IS NOT NULL) AS has_image,
 NOT EXISTS(SELECT 1 FROM draft_product_images i WHERE i.draft_id=d.id AND i.state <> 'attached') AS image_attached,
 '[]' AS images`;

export async function getDraft(id: string): Promise<ProductDraft> {
  const result = await getMysqlPool().query<ProductDraft>(
    `SELECT ${columns} FROM product_drafts d WHERE d.id=$1`,
    [id],
  );
  if (!result.rows[0]) throw new AdminError("Draft not found.");
  assertEnvironment(result.rows[0].is_test);
  return loadPictures(result.rows[0]);
}

async function loadPictures(draft: ProductDraft): Promise<ProductDraft> {
  const images = await getMysqlPool().query<DraftPicture>("SELECT id,image_type,position,is_primary,state,image_bytes IS NOT NULL AS has_bytes FROM draft_product_images WHERE draft_id=$1 ORDER BY position", [draft.id]);
  return { ...draft, images: images.rows.map((image) => ({ ...image, has_bytes: !!image.has_bytes })) };
}

export async function listDrafts() {
  const result = await getMysqlPool().query<ProductDraft>(`SELECT ${columns} FROM product_drafts d WHERE d.is_test=${isTestApp() ? 1 : 0} AND (d.product_id IS NULL OR EXISTS(SELECT 1 FROM draft_product_images i WHERE i.draft_id=d.id AND i.state <> 'attached')) ORDER BY d.updated_at DESC`);
  return Promise.all(result.rows.map(loadPictures));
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
  values = { ...values, name: environmentName(values.name, isTestApp(), 200) };
  if (expected) await getDraft(id);
  const client = await getMysqlPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT GET_LOCK(SHA2(CONCAT('jm:0:', $1),256),10) AS locked", [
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
        "INSERT INTO product_drafts(id,name,description,price,currency,revision,is_test) VALUES($1,$2,$3,$4,$5,$6,$7) ON DUPLICATE KEY UPDATE id=id",
        [
          id,
          values.name,
          values.description,
          values.price,
          values.currency,
          randomUUID(),
          isTestApp(),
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
  work: (client: import("@/shared/database/mysql").PoolClient) => Promise<void>,
) {
  await getDraft(id);
  const client = await getMysqlPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT GET_LOCK(SHA2(CONCAT('jm:0:', $1),256),10) AS locked", [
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
      "SELECT count(*) AS count,COALESCE(max(position),-1)+1 AS position FROM draft_product_images WHERE draft_id=$1",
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
      "SELECT is_primary FROM draft_product_images WHERE id=$1 AND draft_id=$2 FOR UPDATE",
      [imageId, id],
    );
    if (!removed.rowCount) throw new AdminError("Draft picture not found.");
    await client.query("DELETE FROM draft_product_images WHERE id=$1 AND draft_id=$2", [imageId, id]);
    if (removed.rows[0].is_primary)
      await client.query(
        "UPDATE draft_product_images SET is_primary=true WHERE id=(SELECT candidate.id FROM (SELECT id FROM draft_product_images WHERE draft_id=$1 ORDER BY position LIMIT 1) AS candidate)",
        [id],
      );
  });
}

export async function draftImage(id: string, imageId?: string) {
  await getDraft(id);
  return (
    await getMysqlPool().query<{
      image_bytes: Buffer | null;
      image_type: string;
    }>(
      "SELECT image_bytes,image_type FROM draft_product_images WHERE draft_id=$1 AND ($2 IS NULL OR id=$2) ORDER BY is_primary DESC,position LIMIT 1",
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
  const client = await getMysqlPool().connect();
  const source = `WITH summaries AS (
    SELECT d.id,d.name,d.price,d.currency,d.updated_at,
      CASE WHEN COALESCE(d.product_id,r.product_id) IS NOT NULL THEN 'live'
           WHEN r.request_id IS NOT NULL THEN 'review' ELSE 'private' END AS state,
      (SELECT count(*) FROM draft_product_images i WHERE i.draft_id=d.id) AS pictures,
      (SELECT count(*) FROM draft_product_images i WHERE i.draft_id=d.id AND i.state='attached') AS attached
    FROM product_drafts d LEFT JOIN admin_product_creations r ON r.request_id=d.id
    WHERE d.is_test=${isTestApp() ? 1 : 0} AND (d.product_id IS NULL OR EXISTS(SELECT 1 FROM draft_product_images i WHERE i.draft_id=d.id AND i.state <> 'attached'))
  ), filtered AS (SELECT * FROM summaries WHERE position(lower($1) in lower(name)) > 0 AND ($2='all' OR state=$2))`;
  try {
    await client.query("START TRANSACTION WITH CONSISTENT SNAPSHOT");
    const total = (await client.query<{ total: number }>(`${source} SELECT count(*) AS total FROM filtered`, [input.q, input.state])).rows[0].total;
    const current = Math.min(input.page, Math.max(1, Math.ceil(total / 25)));
    const data = (await client.query<DraftSummary>(`${source} SELECT id,name,price,currency,state,pictures,attached FROM filtered ORDER BY updated_at DESC,id LIMIT 25 OFFSET $3`, [input.q, input.state, (current - 1) * 25])).rows;
    await client.query("COMMIT");
    return { data, meta: { total, per_page: 25, current_page: current } };
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
