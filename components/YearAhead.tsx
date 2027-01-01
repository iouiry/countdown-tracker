"use client";

import { useEffect, useRef, useState } from "react";
import { monthsAhead, periodOf } from "@/lib/dates";
import type { ReleaseItem } from "@/lib/types";

const SHORT_MONTH = new Intl.DateTimeFormat("en-US", { month: "short" });
const periodId = (key: string) => `period-${key}`;

/**
 * The next twelve months as a strip, one mark per title on its release day
 * (the Next up title in gold). A month jumps to its place on the wall, and the
 * month you're looking at is underlined. Stays at the top while you scroll.
 */
export function YearAhead({
  items,
  hero,
  periods,
  now,
}: {
  /** The titles on the wall, soonest first (without the hero). */
  items: ReleaseItem[];
  hero: ReleaseItem | undefined;
  /** The wall's sections, in order. */
  periods: { key: string; title: string; count: number }[];
  now: number;
}) {
  const months = monthsAhead(now);
  const dated = items.filter((i) => i.precision === "day" && periodOf(i, now).key !== "released");
  const inMonth = (key: string) => dated.filter((i) => i.releaseDate!.startsWith(key));

  const cells = months.map(({ key, y, m }) => {
    const own = inMonth(key);
    const section = periods.find((p) => p.key === key)?.key ?? (own[0] && periodOf(own[0], now).key);
    return { key, label: SHORT_MONTH.format(new Date(y, m - 1, 1)), year: m === 1 ? y : null, own, section };
  });
  // What the twelve months can't show: later years, vague dates, undated and out now.
  const covered = new Set(["week", ...months.map((m) => m.key)]);
  const rest = periods.filter((p) => !covered.has(p.key));
  const last = { undated: "No date", released: "Out now" } as Record<string, string>;
  const extras = [
    ...(rest.some((p) => !last[p.key]) ? [{ key: "beyond", label: "Later", section: rest.find((p) => !last[p.key])!.key, count: rest.filter((p) => !last[p.key]).reduce((n, p) => n + p.count, 0) }] : []),
    ...rest.filter((p) => last[p.key]).map((p) => ({ key: p.key, label: last[p.key], section: p.key, count: p.count })),
  ];

  /** The month last jumped to: wins when several periods share its row. */
  const picked = useRef<string | null>(null);
  const [active, setActive] = useActivePeriod(periods.map((p) => p.key).join("|"), picked);
  const activeCell = cells.find((c) => c.section === active)?.key ?? extras.find((e) => e.section === active || (e.key === "beyond" && rest.some((p) => p.key === active && !last[p.key])))?.key;

  const jump = (section: string) => {
    picked.current = section;
    setActive(section); // the page may already be on its row, and then nothing scrolls
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(periodId(section))?.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
  };

  const look = (key: string) =>
    `month relative flex min-w-18 flex-1 flex-col justify-end gap-0.5 pt-3 pb-2.5 text-left text-base leading-tight transition-colors enabled:cursor-pointer ${
      key === activeCell ? "text-ink font-bold after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-accent" : "text-muted enabled:hover:text-ink disabled:text-faint"
    }`;

  return (
    <nav aria-label="Jump to a month" className="sticky top-0 z-20 border-b-[1.5px] border-rule bg-paper">
      <div className="wrap flex overflow-x-auto [scrollbar-width:none]">
        {cells.map((c) => {
          const heroDay = hero?.releaseDate?.startsWith(c.key) ? hero.releaseDate : null;
          return (
            <button
              key={c.key}
              type="button"
              disabled={!c.section}
              onClick={() => c.section && jump(c.section)}
              aria-label={`${c.label}: ${titles(c.own.length + (heroDay ? 1 : 0))}`}
              aria-current={c.key === activeCell ? "true" : undefined}
              className={look(c.key)}
            >
              <span aria-hidden className="relative mr-2 mb-1 block h-5 border-b-[1.5px] border-rule">
                {c.own.map((i) => (
                  <Tick key={i.key} date={i.releaseDate!} className="h-3 bg-accent" />
                ))}
                {heroDay && <Tick date={heroDay} className="h-5 bg-gold" />}
              </span>
              <span>
                {c.label}
                {c.year && <span className="ml-1 font-normal text-faint max-xl:hidden">{c.year}</span>}
              </span>
              <Count n={c.own.length + (heroDay ? 1 : 0)} />
            </button>
          );
        })}
        {extras.map((e) => (
          <button key={e.key} type="button" onClick={() => jump(e.section)} aria-current={e.key === activeCell ? "true" : undefined} className={`${look(e.key)} min-w-20 pl-4`}>
            <span className="whitespace-nowrap">{e.label}</span>
            <Count n={e.count} />
          </button>
        ))}
      </div>
    </nav>
  );
}

const titles = (n: number) => (n === 1 ? "1 title" : `${n} titles`);

/** "6 titles" under a month; an empty month keeps the line, so the row stays even. */
function Count({ n }: { n: number }) {
  return <span className="whitespace-nowrap text-sm font-normal text-faint">{n ? titles(n) : "\u00a0"}</span>;
}

function Tick({ date, className }: { date: string; className: string }) {
  return <span className={`tick absolute bottom-0 w-[3px] ${className}`} style={{ left: `${((Number(date.slice(8)) - 1) / 31) * 100}%` }} />;
}

/** The wall section at the top of the screen, if you've scrolled to the wall. */
function useActivePeriod(keys: string, picked: React.RefObject<string | null>) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      // The last row that has reached the upper part of the screen, and the periods starting on it.
      let rowTop = -Infinity;
      let row: string[] = [];
      for (const key of keys.split("|")) {
        const top = document.getElementById(periodId(key))?.getBoundingClientRect().top;
        if (top === undefined || top >= window.innerHeight * 0.4) continue;
        if (Math.abs(top - rowTop) < 2) row.push(key);
        else if (top > rowTop) [rowTop, row] = [top, [key]];
      }
      const chosen = picked.current;
      setActive(chosen && row.includes(chosen) ? chosen : (row[0] ?? null));
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(measure);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [keys, picked]);
  return [active, setActive] as const;
}
