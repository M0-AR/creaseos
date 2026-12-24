import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import Localizer from "@/components/Localizer";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://m0-ar.github.io/creaseos/app/"),
  title: {
    default: "CreaseOS — packaging dielines on your machine",
    template: "%s · CreaseOS",
  },
  description:
    "Generate true-scale packaging dielines, lay out artwork, check it for print, preview the fold in 3D and export SVG, DXF, PDF and proof packs. Runs fully on your machine.",
};

const NAV_LINKS = [
  { href: "/dielines", label: "Dielines" },
  { href: "/mockups", label: "Mockups" },
  { href: "/tools", label: "Tools" },
  { href: "/studio", label: "Studio" },
  { href: "/learn", label: "Learn" },
  { href: "/industries", label: "Industries" },
  { href: "/glossary", label: "Glossary" },
] as const;

/** Secondary pages, linked from the footer so the top menu stays short. */
const FOOTER_LINKS = [
  { href: "/mockups", label: "Mockups" },
  { href: "/industries", label: "Packaging by industry" },
  { href: "/seasonal", label: "Seasonal bundles" },
  { href: "/showcase", label: "Launch showcases" },
  { href: "/standards", label: "Packaging standards" },
  { href: "/glossary", label: "Glossary" },
  { href: "/tools", label: "Tools" },
] as const;

function LogoMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="2.5 1.5"
      />
    </svg>
  );
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Localizer />
        <header className="sticky top-0 z-30 border-b border-line/80 bg-white/85 backdrop-blur">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link
              href="/"
              data-no-i18n="true"
              className="flex items-center gap-2 font-semibold tracking-tight text-ink"
            >
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand text-white">
                <LogoMark />
              </span>
              <span>
                Crease<span className="text-brand">OS</span>
              </span>
            </Link>
            <nav aria-label="Main" className="hidden items-center gap-1 text-sm lg:flex">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-full px-3 py-1.5 text-muted transition hover:bg-brand-soft hover:text-ink"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <div className="flex shrink-0 items-center gap-2 text-sm">
              <Link
                href="/tools/dieline-generator"
                className="rounded-full bg-brand px-3.5 py-1.5 font-medium text-white transition hover:bg-brand-dark"
              >
                Generator
              </Link>
              <LanguageSwitcher />
            </div>
          </div>
          <nav
            aria-label="Main"
            className="mx-auto flex w-full max-w-6xl gap-1 overflow-x-auto px-3 pb-2 text-sm lg:hidden"
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="shrink-0 rounded-full px-3 py-1 text-muted transition hover:bg-brand-soft hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </header>

        <div className="flex-1">{children}</div>

        <footer className="border-t border-line bg-white">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <p>CreaseOS — your machine, your files, no account.</p>
              <nav aria-label="More pages" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                {FOOTER_LINKS.map((link) => (
                  <Link key={link.href} href={link.href} className="transition hover:text-brand">
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>
            <p className="text-xs">
              Cut lines are red &amp; solid. Crease lines are blue &amp; dashed. Units: mm.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
