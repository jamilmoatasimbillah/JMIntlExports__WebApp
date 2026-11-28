"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { safeListReturn } from "@/shared/utils/admin-table";

export function AdminBackLink() {
  const search = useSearchParams();

  return (
    <Link
      href={safeListReturn(search.get("returnTo"))}
      className="text-sm text-stone-500 underline"
    >
      ← Products
    </Link>
  );
}
