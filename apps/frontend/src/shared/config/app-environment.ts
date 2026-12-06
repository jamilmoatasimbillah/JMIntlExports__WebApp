import "server-only";

import { parseAppEnvironment } from "@/shared/utils/app-environment";
import { AdminError } from "@/shared/utils/admin-error";

export function appEnvironment() {
  return parseAppEnvironment(process.env.APP_ENV);
}
export function isTestApp() {
  return appEnvironment() === "test";
}
export function assertEnvironment(test: boolean) {
  if (test !== isTestApp())
    throw new AdminError("This record belongs to a different application environment.");
}
