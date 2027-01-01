"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SlideHighlight } from "./SlideHighlight";

const LINKS = [
  { href: "/", label: "My list" },
  { href: "/discover", label: "Coming soon" },
];

export function NavLinks() {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const activeIndex = LINKS.findIndex((l) => isActive(l.href));
  return (
    <nav aria-label="Main" className="max-sm:order-3 max-sm:w-full">
      <SlideHighlight
        activeIndex={activeIndex}
        className="flex items-center max-sm:rounded-md max-sm:bg-raise"
        render={(highlighted, styled) =>
          LINKS.map((l, i) => {
            const look = highlighted || i === styled ? "bg-ink text-paper" : "text-muted hover:text-ink";
            return (
              <Link
                key={l.href}
                href={l.href}
                tabIndex={highlighted ? -1 : undefined}
                aria-current={!highlighted && isActive(l.href) ? "page" : undefined}
                className={`flex min-h-11 items-center justify-center whitespace-nowrap rounded-md px-4 max-sm:px-2 text-base font-bold max-sm:flex-1 transition-colors ${look}`}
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
