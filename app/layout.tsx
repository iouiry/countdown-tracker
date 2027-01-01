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
        <header className="wrap flex flex-wrap items-center gap-x-6 gap-y-1 py-3 sm:py-4">
          <Link href="/" className="wordmark text-xl sm:text-2xl leading-none py-2">
            Countdowns
          </Link>
          <NavLinks />
          {/* Phone: name and theme on the first row, pages and country on the second. */}
          <div className="ml-auto max-sm:order-4">
            <RegionPicker />
          </div>
          <div className="-mr-2.5 max-sm:order-2 max-sm:ml-auto sm:-ml-5">
            <ThemeToggle />
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <DetailsHost />
        <footer className="wrap pt-20 pb-12">
          <div className="border-t-[1.5px] border-rule pt-5 text-sm text-faint">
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
