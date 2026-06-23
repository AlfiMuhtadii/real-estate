import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Showrooms — Gpa The Luxury",
  description: "Enter an interactive Blueprint Neon showroom.",
};

// Seeded demo project slug (see prisma/seed.js).
const DEMO_SLUG = "gpa-the-luxury-residences";

export default function ShowroomIndexPage() {
  return (
    <main
      className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-6"
      style={{
        background:
          "radial-gradient(ellipse at 50% 35%, rgba(200,168,90,0.07) 0%, transparent 60%), linear-gradient(160deg, #0a0e14 0%, #11161f 100%)",
      }}
    >
      {/* Subtle ambient teal accent — mirrored from StaticFallback */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 15% 80%, rgba(43,140,140,0.06) 0%, transparent 50%)",
        }}
      />

      <div className="relative max-w-lg text-center motion-safe:animate-fade-in-slow">
        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-brand-gold">
          Gpa The Luxury
        </p>
        <h1 className="mt-4 text-3xl font-semibold text-brand-ivory">
          Enter the private showroom
        </h1>
        <p className="mt-4 text-sm leading-7 text-brand-ivory/65">
          A quiet, cinematic walkthrough of the residence — explore each space at
          your own pace.
        </p>

        <hr className="mx-auto mt-8 w-10 border-t border-brand-gold/30" />

        <Link
          href={`/showroom/${DEMO_SLUG}`}
          className="mt-8 inline-block rounded-full bg-brand-gold px-8 py-3 text-sm font-semibold text-brand-charcoal transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-ivory"
        >
          Begin the experience
        </Link>
      </div>
    </main>
  );
}
