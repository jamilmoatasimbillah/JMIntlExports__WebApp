import Link from "next/link";

type CheckoutReturnProps = { cancelled: boolean };

export function CheckoutReturn({ cancelled }: CheckoutReturnProps) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-[#f8f8f1] px-6 py-16 text-[#293e34]">
      <div className="max-w-lg rounded-3xl border border-[#deded2] bg-white p-8 sm:p-12">
        <p className="text-xs font-semibold tracking-widest uppercase">
          JM International Exports
        </p>
        <h1 className="mt-6 font-serif text-4xl">
          {cancelled ? "Back from checkout" : "Thank you for visiting"}
        </h1>
        <p className="mt-5 leading-7 text-stone-600">
          {cancelled
            ? "You’ve returned from checkout. You can browse the collection and start a new checkout whenever you’re ready."
            : "You’ve returned from Hostinger checkout. Please check Hostinger and your email for payment status. Paid orders still require admin confirmation of stock and delivery."}
        </p>

        {!cancelled && (
          <p className="mt-4 text-sm leading-6 text-stone-500">
            This page does not verify payment. Test checkouts do not represent a
            live payment.
          </p>
        )}
        <Link
          href="/"
          className="mt-8 inline-block rounded-full bg-[#244b3f] px-6 py-3 text-sm font-semibold text-white"
        >
          Back to products
        </Link>
      </div>
    </main>
  );
}
