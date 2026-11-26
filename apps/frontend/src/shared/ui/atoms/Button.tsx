import type { ButtonHTMLAttributes } from "react";

export function Button({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#244b3f] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#18392f] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#244b3f] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}
