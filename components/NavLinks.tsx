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
    <nav aria-label="Main" className="max-sm:order-3">
      <SlideHighlight
        activeIndex={activeIndex}
        className="flex items-center"
        render={(highlighted, styled) =>
          LINKS.map((l, i) => {
            const look = highlighted || i === styled ? "bg-ink text-paper" : "text-muted hover:text-ink";
            return (
              <Link
                key={l.href}
                href={l.href}
                tabIndex={highlighted ? -1 : undefined}
                aria-current={!highlighted && isActive(l.href) ? "page" : undefined}
                className={`rounded-md px-3 sm:px-4 py-2 text-[0.9375rem] font-bold transition-colors ${look}`}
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
