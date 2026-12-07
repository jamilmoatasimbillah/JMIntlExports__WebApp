import Image from "next/image";

export function HomeHero() {
  return (
    <section
      aria-labelledby="home-title"
      className="mx-auto max-w-7xl px-6 pt-10 pb-12 sm:px-12 lg:pt-16"
    >
      <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <div className="py-4">
          <p className="flex items-center gap-3 text-xs font-semibold tracking-[0.18em] text-[#687b58] uppercase">
            <span className="h-px w-8 bg-[#687b58]" /> Rooted in India
          </p>
          <h1
            id="home-title"
            className="mt-6 font-serif text-5xl leading-[1.08] tracking-tight sm:text-6xl xl:text-7xl"
          >
            Goodness from
            <br />
            the ground up.
          </h1>
          <p className="mt-6 max-w-md text-base leading-8 text-stone-600">
            Dry fruits, potatoes, onions, and more. Discover the JM
            International Exports collection. Based in India, we welcome both
            retail customers and business buyers.
          </p>
          <a
            href="#products"
            className="mt-8 inline-flex min-h-12 items-center gap-8 rounded-full bg-[#244b3f] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#18392e]"
          >
            Explore our collection <span aria-hidden="true">↗</span>
          </a>
          <p className="mt-6 text-xs tracking-wide text-stone-500">
            Dry fruits <span className="px-2">/</span> Fresh produce{" "}
            <span className="px-2">/</span> Everyday essentials
          </p>
        </div>

        <div className="relative pb-14 pl-0 sm:pl-5">
          <div className="relative aspect-[6/5] overflow-hidden rounded-t-[6rem] rounded-br-3xl rounded-bl-3xl bg-[#e9e1d0]">
            <Image
              src="/images/storefront/india-harvest-hero.webp"
              alt="Illustrative arrangement of dry fruits, potatoes and red onions"
              fill
              sizes="(min-width: 1024px) 55vw, 100vw"
              preload
              className="object-cover"
            />
          </div>
          <div className="absolute right-4 bottom-0 flex max-w-[85%] items-center gap-4 rounded-2xl border border-[#e5e0d3] bg-[#fffdf6] p-3 shadow-lg sm:right-8 sm:p-4">
            <Image
              src="/images/storefront/india-produce.webp"
              alt="Illustrative harvest baskets of potatoes and red onions"
              width={96}
              height={64}
              className="h-16 w-auto rounded-xl object-cover"
            />
            <div className="pr-2">
              <p className="text-[10px] tracking-[0.12em] text-stone-500 uppercase">
                The JM collection
              </p>
              <p className="mt-1 font-serif text-xl">
                A world of good produce.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-12 grid gap-8 border-y border-[#deded2] py-8 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold tracking-[0.15em] text-[#687b58] uppercase">
            For your home · B2C
          </p>
          <h2 className="mt-3 font-serif text-2xl">
            Everyday essentials, personal choice.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-7 text-stone-600">
            Discover dry fruits and fresh produce for your kitchen. Choose the
            available packs and quantities that suit your household.
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold tracking-[0.15em] text-[#687b58] uppercase">
            For your business · B2B
          </p>
          <h2 className="mt-3 font-serif text-2xl">
            Open to wholesale and trade.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-7 text-stone-600">
            We welcome retailers, wholesalers, and other business buyers.
            Explore our range of dry fruits, potatoes, and onions for your
            purchasing needs.
          </p>
        </div>
      </div>
    </section>
  );
}
