"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Watchlist" },
  { href: "/discover", label: "Discover" },
];

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className="flex items-center gap-1 rounded-full border border-line bg-panel p-1 backdrop-blur-md" aria-label="Main">
      {LINKS.map((l) => {
        const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`px-3 sm:px-4 py-1.5 rounded-full text-sm transition-colors ${
              active ? "bg-pulse text-midnight font-semibold" : "text-muted hover:text-signal"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
