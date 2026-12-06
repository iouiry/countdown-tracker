import type { Metadata } from "next";
import { Albert_Sans, Archivo } from "next/font/google";
import Link from "next/link";
import { NavLinks } from "@/components/NavLinks";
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
    <html lang="en" className={`${display.variable} ${body.variable} h-full`}>
      <body className="min-h-full flex flex-col">
        <div className="halftone" aria-hidden />
        <header className="mx-auto w-full max-w-6xl px-4 sm:px-8 pt-6 sm:pt-8 flex items-center justify-between gap-4">
          <Link href="/" className="headline text-xl sm:text-3xl leading-none">
            Countdowns<span className="text-accent">.</span>
          </Link>
          <NavLinks />
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 sm:px-8 flex-1">{children}</main>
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
