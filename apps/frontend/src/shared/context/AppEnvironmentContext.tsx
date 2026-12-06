"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { AppEnvironment } from "@/shared/utils/app-environment";

const AppEnvironmentContext = createContext<AppEnvironment>("test");

export function AppEnvironmentProvider({ environment, children }: {
  environment: AppEnvironment;
  children: ReactNode;
}) {
  return (
    <AppEnvironmentContext.Provider value={environment}>
      {environment === "test" && (
        <aside aria-label="Application test environment" className="border-b border-amber-300 bg-amber-100 px-4 py-3 text-center text-sm text-amber-950">
          <strong>TEST APP</strong> · Products and SKUs are marked as test in the shared store. Checkout can still charge real money unless Hostinger test payment is used.
        </aside>
      )}

      {children}
    </AppEnvironmentContext.Provider>
  );
}

export function useAppEnvironment() {
  return useContext(AppEnvironmentContext);
}
