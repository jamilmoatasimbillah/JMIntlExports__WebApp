"use client";

import Link from "next/link";

import { Button } from "@/shared/ui/atoms/Button";

export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto mt-16 max-w-lg space-y-5 rounded-2xl border border-stone-200 bg-white p-8">
      <h1 className="font-serif text-3xl">Administration is unavailable</h1>
      <p role="alert" className="text-sm leading-6">
        Please try again. If this continues, ask the site operator to check the
        admin database setup.
      </p>
      <Button onClick={reset}>Try again</Button>
      <Link href="/" className="block text-sm underline">
        Back to store
      </Link>
    </main>
  );
}
