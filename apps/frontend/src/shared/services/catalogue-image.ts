import "server-only";

import { isTestApp } from "@/shared/config/app-environment";

import { z } from "zod";
import { getMysqlPool } from "@/shared/database/mysql";
import { currentAdmin } from "@/shared/auth/session";

export const catalogueImageDependencies = {
  admin: currentAdmin,
  pool: getMysqlPool,
};

export async function catalogueImageResponse(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  try {
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success)
      return new Response(null, { status: 404, headers });
    const row = (
      await catalogueImageDependencies
        .pool()
        .query<{ image_bytes: Buffer; content_type: string; status: string }>(
          `SELECT i.image_bytes,i.content_type,p.status FROM catalogue_images i JOIN catalogue_products p ON p.id=i.product_id WHERE i.id=$1 AND p.is_test=${isTestApp() ? 1 : 0}`,
          [id],
        )
    ).rows[0];
    if (
      !row ||
      (row.status !== "published" &&
        !(await catalogueImageDependencies.admin()))
    )
      return new Response(null, { status: 404, headers });
    return new Response(new Uint8Array(row.image_bytes), {
      headers: { ...headers, "Content-Type": row.content_type },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
