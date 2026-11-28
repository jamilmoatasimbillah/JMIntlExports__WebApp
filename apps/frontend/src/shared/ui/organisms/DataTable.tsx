import type { ReactNode } from "react";

export type TableColumn<T> = {
  id: string;
  label: ReactNode;
  numeric?: boolean;
  sort?: "ascending" | "descending";
  render: (row: T) => ReactNode;
};

export function DataTable<T>({
  label,
  columns,
  rows,
  rowId,
  loading = false,
  error = "",
  retry,
  empty,
  footer,
}: {
  label: string;
  columns: TableColumn<T>[];
  rows: T[];
  rowId: (row: T) => string;
  loading?: boolean;
  error?: string;
  retry?: () => void;
  empty: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      aria-busy={loading}
      className="min-w-0 overflow-hidden rounded-xl border border-stone-200 bg-white"
    >
      {(loading || error) && (
        <div
          role={error ? "alert" : "status"}
          className={`border-b border-stone-200 px-4 py-3 text-sm ${error ? "bg-red-50 text-red-800" : "text-stone-500"}`}
        >
          {error
            ? `${error}${rows.length ? " Previously loaded rows are unconfirmed." : ""}`
            : rows.length
              ? "Refreshing… Previous values may have changed."
              : "Loading records…"}
          {error && retry && (
            <button
              type="button"
              onClick={retry}
              className="ml-3 min-h-6 underline"
            >
              Retry
            </button>
          )}
        </div>
      )}
      <div
        role="region"
        aria-label={`${label}, scroll horizontally for all columns`}
        tabIndex={0}
        className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#244b3f]"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{label}</caption>
          <thead className="border-b border-stone-200 bg-stone-50 text-xs text-stone-600">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  aria-sort={column.sort}
                  className={`whitespace-nowrap px-4 py-3 font-semibold ${column.numeric ? "text-right" : ""}`}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {loading && !rows.length
              ? Array.from({ length: 5 }, (_, index) => (
                  <tr key={index} aria-hidden="true">
                    {columns.map((column) => (
                      <td key={column.id} className="px-4 py-4">
                        <div className="h-4 min-w-16 animate-pulse rounded bg-stone-100" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr key={rowId(row)} className="hover:bg-stone-50/70">
                    {columns.map((column) => (
                      <td
                        key={column.id}
                        className={`h-12 px-4 py-3 align-top ${column.numeric ? "text-right tabular-nums" : ""}`}
                      >
                        {column.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {!loading && !error && !rows.length && (
        <div className="p-10 text-center text-sm text-stone-500">{empty}</div>
      )}
      {footer && (
        <div className="border-t border-stone-200 px-4 py-3">{footer}</div>
      )}
    </section>
  );
}

export function TablePagination({
  page,
  pageSize,
  total,
  change,
  disabled = false,
}: {
  page: number;
  pageSize: number;
  total: number;
  change: (page: number) => void;
  disabled?: boolean;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav
      aria-label="Table pagination"
      className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600"
    >
      <span>
        {total
          ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`
          : "0 records"}
      </span>
      <div className="flex items-center gap-4">
        <button
          type="button"
          disabled={disabled || page <= 1}
          onClick={() => change(page - 1)}
          className="min-h-8 underline disabled:opacity-40"
        >
          Previous
        </button>
        <span>
          Page {page} of {pages}
        </span>
        <button
          type="button"
          disabled={disabled || page >= pages}
          onClick={() => change(page + 1)}
          className="min-h-8 underline disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </nav>
  );
}
