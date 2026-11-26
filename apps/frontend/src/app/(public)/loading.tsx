import { StoreLayout } from "@/features/catalog/components/StoreLayout";

export default function Loading() {
  return (
    <StoreLayout>
      <div role="status" className="mx-auto max-w-6xl px-6 py-24 sm:px-12">
        <p className="font-serif text-3xl">Loading our collection…</p>
        <div aria-hidden="true" className="mt-8 h-96 animate-pulse rounded-3xl bg-stone-200 motion-reduce:animate-none" />
      </div>
    </StoreLayout>
  );
}
