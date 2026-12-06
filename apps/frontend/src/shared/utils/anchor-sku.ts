import { z } from "zod";

import { environmentSku } from "@/shared/utils/app-environment";

export function anchorSku(productId: string, test: boolean) {
  const uuid = z.uuid().parse(productId);
  // Preserve all 128 UUID bits in 22 URL-safe characters. TEST-AN- totals 30.
  const identity = Buffer.from(uuid.replaceAll("-", ""), "hex").toString("base64url");
  return environmentSku(`AN-${identity}`, test);
}
