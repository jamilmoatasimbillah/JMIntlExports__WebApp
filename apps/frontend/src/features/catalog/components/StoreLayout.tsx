import Link from "next/link";
import { CartLink } from "@/shared/components/storefront/CartLink";
import type { ReactNode } from "react";

export function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-[#f8f8f1] text-[#293e34]">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-4">
        Skip to content
      </a>
      <div className="bg-[#244b3f] px-6 py-2.5 text-center text-[11px] tracking-[0.13em] text-[#f5f1df] uppercase">
        India-based · Dry fruits & fresh produce
      </div>

      <header className="border-b border-[#deded2] px-6 sm:px-12">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 py-5">
          <Link
            href="/"
            className="flex items-center gap-3"
            aria-label="JM International Exports home"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#244b3f] font-serif text-xl">
              JM
            </span>
            <span className="text-xs leading-5 font-semibold tracking-[0.12em] uppercase">
              JM International
              <br />
              Exports
            </span>
          </Link>

          <nav aria-label="Main navigation" className="flex items-center gap-5">
            <Link
              href="/#products"
              className="hidden text-sm font-medium hover:underline sm:block"
            >
              Our collection
            </Link>
            <CartLink />
          </nav>
        </div>
      </header>

      <main id="main" className="flex-1">
        {children}
      </main>

      <footer className="mt-16 border-t border-[#deded2] px-6 py-8 text-xs text-stone-600 sm:px-12">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4">
          <span>JM International Exports</span>
          <span>Dry fruits · Potatoes · Onions · Based in India</span>
        </div>
      </footer>
    </div>
  );
}
