import type { ReactNode } from "react";

import { AdminBackLink } from "@/features/admin/components/AdminBackLink";

export function EditorHeader({
  title,
  subtitle,
  state,
  actions,
}: {
  title: string;
  subtitle: string;
  state: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-7">
      <AdminBackLink />
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="mb-2 text-xs font-medium tracking-wider text-stone-500 uppercase">
            {state}
          </p>
          <h1 className="max-w-4xl break-words text-2xl font-semibold tracking-tight sm:text-3xl">
            {title}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-500">
            {subtitle}
          </p>
        </div>
        {actions}
      </div>
    </header>
  );
}

export function EditorSection({
  title,
  description,
  children,
  footer,
  id,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  id?: string;
}) {
  return (
    <section
      id={id}
      className="min-w-0 scroll-mt-6 overflow-hidden rounded-xl border border-stone-200 bg-white"
    >
      <div className="border-b border-stone-100 px-5 py-4 sm:px-6">
        <h2 className="text-base font-semibold">{title}</h2>
        {description && (
          <p className="mt-1 text-xs leading-5 text-stone-500">{description}</p>
        )}
      </div>
      <div className="p-5 sm:p-6">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 bg-stone-50/60 px-5 py-4 sm:px-6">
          {footer}
        </div>
      )}
    </section>
  );
}
