import type { Metadata } from "next";
import { Martian_Mono, Schibsted_Grotesk } from "next/font/google";
import Link from "next/link";
import { NavLinks } from "@/components/NavLinks";
import "./globals.css";

const display = Martian_Mono({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["wdth"],
});

const body = Schibsted_Grotesk({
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
        <div className="atmosphere" aria-hidden>
          <div className="streak a" />
          <div className="streak b" />
          <div className="grid" />
          <div className="bokeh" />
          <div className="grain" />
        </div>
        <header className="mx-auto w-full max-w-6xl px-4 sm:px-8 pt-6 sm:pt-8 flex items-center justify-between gap-4">
          <Link href="/" className="group inline-flex items-center gap-3">
            <span className="beacon size-2.5 rounded-full bg-pulse" aria-hidden />
            <span className="font-display font-bold text-lg sm:text-xl tracking-tight [font-stretch:112%]">
              Countdowns
            </span>
          </Link>
          <NavLinks />
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 sm:px-8 flex-1">{children}</main>
        <footer className="mx-auto w-full max-w-6xl px-4 sm:px-8 py-12 text-sm text-faint">
          <p className="max-w-3xl">
            Movie and TV data from{" "}
            <a className="underline decoration-pulse-line underline-offset-4 hover:text-signal" href="https://www.themoviedb.org" target="_blank" rel="noreferrer">
              TMDB
            </a>
            . This product uses the TMDB API but is not endorsed or certified by TMDB. Game data and images from{" "}
            <a className="underline decoration-pulse-line underline-offset-4 hover:text-signal" href="https://rawg.io" target="_blank" rel="noreferrer">
              RAWG
            </a>
            .
          </p>
        </footer>
      </body>
    </html>
  );
}
