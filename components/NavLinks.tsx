"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SlideHighlight } from "./SlideHighlight";

const LINKS = [
  { href: "/", label: "Watchlist" },
  { href: "/discover", label: "Discover" },
];

export function NavLinks() {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const activeIndex = LINKS.findIndex((l) => isActive(l.href));
  return (
    <nav aria-label="Main">
      <SlideHighlight
        activeIndex={activeIndex}
        className="flex items-center gap-1 bg-ink p-1"
        render={(highlighted, styled) =>
          LINKS.map((l, i) => {
            const look = highlighted || i === styled ? "bg-accent text-paper" : "text-paper-muted hover:text-paper";
            return (
              <Link
                key={l.href}
                href={l.href}
                tabIndex={highlighted ? -1 : undefined}
                aria-current={!highlighted && isActive(l.href) ? "page" : undefined}
                className={`px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-extrabold uppercase sm:tracking-wider transition-colors ${look}`}
              >
                {l.label}
              </Link>
            );
          })
        }
      />
    </nav>
  );
}
