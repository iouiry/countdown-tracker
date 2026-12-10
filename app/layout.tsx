import type { Metadata } from "next";
import { Albert_Sans, Archivo } from "next/font/google";
import Link from "next/link";
import { DetailsHost } from "@/components/DetailsPanel";
import { NavLinks } from "@/components/NavLinks";
import { RegionPicker } from "@/components/RegionPicker";
import { ThemeToggle } from "@/components/ThemeToggle";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const display = Archivo({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["wdth"],
});

const body = Albert_Sans({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Countdowns",
  description: "Release countdowns for the movies, shows and games you're waiting for.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full`} suppressHydrationWarning>
      <head>
        {/* Sets data-theme before first paint, so a light-mode page never flashes navy. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="relative isolate min-h-full flex flex-col">
        {/* Signature: nested red and gold chevrons, as on the club-colours poster. */}
        <svg className="chevrons" viewBox="0 0 250 215" fill="none" aria-hidden>
          <g strokeWidth="20" strokeLinejoin="miter">
            <path d="M-20 92H118L148 -20" stroke="var(--accent)" />
            <path d="M-20 129H149L179 -20" stroke="var(--accent)" />
            <path d="M-20 166H180L210 -20" stroke="var(--trim)" />
            <path d="M-20 203H211L241 -20" stroke="var(--trim)" />
          </g>
          {/* A light runs along each stripe in turn (.chev-spark; hidden under reduced motion). */}
          <g strokeWidth="20" strokeLinejoin="miter" stroke="#F4F5FA">
            <path className="chev-spark" style={{ "--i": 0 } as React.CSSProperties} d="M-20 92H118L148 -20" />
            <path className="chev-spark" style={{ "--i": 1 } as React.CSSProperties} d="M-20 129H149L179 -20" />
            <path className="chev-spark" style={{ "--i": 2 } as React.CSSProperties} d="M-20 166H180L210 -20" />
            <path className="chev-spark" style={{ "--i": 3 } as React.CSSProperties} d="M-20 203H211L241 -20" />
          </g>
        </svg>
        <header className="mx-auto w-full max-w-6xl px-4 sm:px-8 pt-[clamp(4.75rem,10.3vw+0.5rem,7.8rem)] flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <Link href="/" className="headline text-[2.5rem] sm:text-6xl leading-[0.85]">
            Countdowns<span className="text-accent">.</span>
          </Link>
          <div className="flex flex-wrap items-start gap-2">
            <RegionPicker />
            <NavLinks />
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 sm:px-8 flex-1">{children}</main>
        <DetailsHost />
        <footer className="mx-auto w-full max-w-6xl px-4 sm:px-8 py-12">
          <div className="border-t-2 border-ink pt-4 text-sm text-faint">
            <p className="max-w-3xl">
              Movie and TV data from{" "}
              <a className="underline underline-offset-4 hover:text-accent" href="https://www.themoviedb.org" target="_blank" rel="noreferrer">
                TMDB
              </a>
              . This product uses the TMDB API but is not endorsed or certified by TMDB. Game data and images from{" "}
              <a className="underline underline-offset-4 hover:text-accent" href="https://rawg.io" target="_blank" rel="noreferrer">
                RAWG
              </a>
              ; game cover art from{" "}
              <a className="underline underline-offset-4 hover:text-accent" href="https://www.igdb.com" target="_blank" rel="noreferrer">
                IGDB
              </a>
              .
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
