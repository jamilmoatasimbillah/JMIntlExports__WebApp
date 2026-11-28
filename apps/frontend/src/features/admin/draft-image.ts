import "server-only";

import { z } from "zod";

import { currentAdmin } from "@/shared/auth/session";
import { draftImage } from "@/shared/database/drafts";

export async function serveDraftImage(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  try {
    if (!(await currentAdmin()))
      return new Response(null, { status: 401, headers });
    const { id } = await params;
    const parsed = z.uuid().safeParse(id);
    if (!parsed.success) return new Response(null, { status: 404, headers });
    const imageId = new URL(request.url).searchParams.get("image") ?? undefined;
    if (imageId && !z.uuid().safeParse(imageId).success)
      return new Response(null, { status: 404, headers });
    const image = await draftImage(id, imageId);
    if (!image?.image_bytes || !image.image_type)
      return new Response(null, { status: 404, headers });
    return new Response(new Uint8Array(image.image_bytes), {
      headers: { ...headers, "Content-Type": image.image_type },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
