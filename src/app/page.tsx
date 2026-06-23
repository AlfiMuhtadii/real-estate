const foundationItems = [
  "Next.js App Router",
  "Strict TypeScript",
  "Tailwind CSS",
  "Prisma PostgreSQL",
  "Health API",
  "Vitest smoke test"
] as const;

export default function Home() {
  return (
    <main className="min-h-screen bg-brand-ivory text-brand-charcoal">
      <section className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-6 py-16">
        <p className="text-sm font-semibold uppercase text-brand-teal">
          Enterprise Luxury Real Estate
        </p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">
          Gpa The Luxury platform foundation is ready.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-brand-ink">
          Initial multi-tenant product groundwork is in place for backend,
          database, API, and future interactive showroom work.
        </p>
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {foundationItems.map((item) => (
            <div
              className="border border-brand-gold/40 bg-white/70 p-4 text-sm font-medium"
              key={item}
            >
              {item}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
