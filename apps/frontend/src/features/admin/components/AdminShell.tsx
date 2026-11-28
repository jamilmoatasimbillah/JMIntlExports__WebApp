"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Button } from "@/shared/ui/atoms/Button";
import { useLogoutLogic } from "@/features/admin/useLogic";

export function AdminShell({
  email,
  children,
}: {
  email: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { logout, pending, error } = useLogoutLogic();

  return (
    <div className="min-h-screen bg-[#f6f6ef]">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <Link href="/admin/products" className="font-serif text-xl">
            JM International Exports{" "}
            <span className="block font-sans text-xs tracking-widest text-stone-500 uppercase">
              Administration
            </span>
          </Link>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="break-all text-stone-500">{email}</span>
            <Link href="/" className="underline">
              View store
            </Link>
            <Button onClick={logout} disabled={pending}>
              {pending ? "Signing out…" : "Sign out"}
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-8">
        <nav
          aria-label="Administration"
          className="mb-8 flex gap-5 border-b border-stone-300 pb-4 text-sm"
        >
          {[
            { href: "/admin/products", label: "Products, pricing & inventory" },
            { href: "/admin/categories", label: "Categories" },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={
                pathname.startsWith(link.href) ||
                (link.href === "/admin/products" &&
                  pathname.startsWith("/admin/drafts"))
                  ? "page"
                  : undefined
              }
              className="font-semibold aria-[current=page]:text-[#244b3f] aria-[current=page]:underline"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {error && (
          <p role="alert" className="mb-4 text-red-800">
            {error}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}
