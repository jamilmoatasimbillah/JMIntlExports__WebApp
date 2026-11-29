"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";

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
  const mobile = useRef<HTMLDialogElement>(null);
  const links = [
    {
      href: "/admin/orders",
      label: "Orders",
      description: "Paid order confirmation",
    },
    {
      href: "/admin/products",
      label: "Products",
      description: "Catalogue, pricing & stock",
    },
    {
      href: "/admin/categories",
      label: "Categories",
      description: "Storefront organization",
    },
    {
      href: "/admin/hostinger",
      label: "Hostinger SKUs",
      description: "External checkout items",
    },
  ];
  const navigation = (
    <nav aria-label="Administration" className="space-y-2">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          onClick={() => mobile.current?.close()}
          aria-current={
            pathname.startsWith(link.href) ||
            (link.href === "/admin/products" &&
              pathname.startsWith("/admin/drafts"))
              ? "page"
              : undefined
          }
          className="block rounded-lg px-4 py-3 text-stone-600 hover:bg-stone-100 aria-[current=page]:bg-[#e7eee9] aria-[current=page]:text-[#244b3f]"
        >
          <span className="block text-sm font-semibold">{link.label}</span>
          <span className="mt-1 block text-xs opacity-75">
            {link.description}
          </span>
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <a
        href="#admin-content"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-white focus:p-3"
      >
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-stone-200 bg-white p-5 lg:flex">
        <Link
          href="/admin/products"
          className="mb-10 px-4 pt-3 text-lg font-semibold leading-6 text-[#244b3f]"
        >
          JM International
          <br />
          Exports
          <span className="mt-2 block text-[10px] tracking-[0.16em] text-stone-400 uppercase">
            Administration
          </span>
        </Link>
        {navigation}
        <div className="mt-auto border-t border-stone-100 px-4 pt-5 text-xs text-stone-400">
          Catalogue operations
        </div>
      </aside>
      <div className="min-w-0 lg:pl-60">
        <header className="flex min-h-20 flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-white px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => mobile.current?.showModal()}
              className="rounded-lg border border-stone-200 px-3 py-2 text-sm lg:hidden"
              aria-label="Open administration navigation"
            >
              Menu
            </button>
            <span className="text-xs font-medium tracking-wider text-stone-400 uppercase">
              JM International Exports
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="max-w-52 break-all text-stone-500">{email}</span>
            <Link href="/" className="min-h-6 content-center underline">
              View store ↗
            </Link>
            <Button
              onClick={logout}
              disabled={pending}
              className="min-h-9 rounded-lg px-3 py-2 text-xs"
            >
              {pending ? "Signing out…" : "Sign out"}
            </Button>
          </div>
        </header>
        <dialog
          ref={mobile}
          aria-label="Administration navigation"
          className="m-auto w-[min(90vw,24rem)] rounded-xl border border-stone-200 bg-white p-5 backdrop:bg-black/30"
        >
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-semibold">Administration</h2>
            <button
              type="button"
              onClick={() => mobile.current?.close()}
              className="min-h-10 px-3 text-sm underline"
            >
              Close
            </button>
          </div>
          {navigation}
        </dialog>
        <div
          id="admin-content"
          className="mx-auto max-w-[1600px] min-w-0 p-5 sm:p-8"
        >
          {error && (
            <p role="alert" className="mb-4 text-sm text-red-800">
              {error}
            </p>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
