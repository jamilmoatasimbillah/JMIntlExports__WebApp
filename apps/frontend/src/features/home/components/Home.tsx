export function Home() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-stone-200 px-6 py-6 sm:px-12">
        <span className="text-sm font-semibold tracking-[0.12em] uppercase">
          JM International Exports
        </span>
      </header>

      <main className="flex flex-1 items-center px-6 py-20 sm:px-12">
        <div className="mx-auto w-full max-w-5xl">
          <p className="mb-6 text-sm font-medium tracking-[0.16em] text-teal-800 uppercase">
            Welcome
          </p>
          <h1 className="max-w-3xl text-5xl leading-tight font-semibold tracking-tight text-stone-900 sm:text-7xl">
            JM International Exports
          </h1>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-stone-600">
            Our new website is taking shape. Please check back for more.
          </p>
        </div>
      </main>

      <footer className="border-t border-stone-200 px-6 py-6 text-sm text-stone-600 sm:px-12">
        JM International Exports
      </footer>
    </div>
  );
}
