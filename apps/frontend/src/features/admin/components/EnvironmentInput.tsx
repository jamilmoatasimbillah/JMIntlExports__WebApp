"use client";

import type { InputHTMLAttributes } from "react";

import { useAppEnvironment } from "@/shared/context/AppEnvironmentContext";
import { maxSkuLength } from "@/shared/utils/app-environment";
import { Input } from "@/shared/ui/atoms/Input";

export function EnvironmentInput({ kind = "name", ...props }: InputHTMLAttributes<HTMLInputElement> & { kind?: "name" | "sku" }) {
  const environment = useAppEnvironment();

  return (
    <span className="flex items-center gap-2">
      {environment === "test" && (
        <span aria-label="Permanent test prefix" className="mt-2 shrink-0 rounded border border-amber-300 bg-amber-50 px-2 py-3 font-mono text-xs text-amber-950">
          {kind === "sku" ? "TEST-" : "[TEST]"}
        </span>
      )}

      <Input
        {...props}
        maxLength={kind === "sku" ? maxSkuLength - (environment === "test" ? 5 : 0) : props.maxLength}
      />
    </span>
  );
}
