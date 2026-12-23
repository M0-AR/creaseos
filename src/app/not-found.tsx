import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  description: "This CreaseOS page does not exist. Go back to the home page, the dieline library, the tools or the Studio.",
};

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/dielines", label: "Dielines" },
  { href: "/tools", label: "Tools" },
  { href: "/studio", label: "Studio" },
] as const;

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-20 text-center sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Error 404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Page not found</h1>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted">
        This page does not exist. The link may be old or mistyped. Pick a place to continue:
      </p>
      <nav aria-label="Pages" className="mt-8 flex flex-wrap justify-center gap-2">
        {LINKS.map((link, i) => (
          <Link
            key={link.href}
            href={link.href}
            className={
              i === 0
                ? "rounded-full bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-dark"
                : "rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-ink transition hover:border-brand hover:text-brand-dark"
            }
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </main>
  );
}
