"use client";

import { Fragment } from "react";
import { countdownParts, formatRelease } from "@/lib/dates";
import type { DatePrecision } from "@/lib/types";
import { useNow } from "./useNow";

const pad = (n: number) => String(n).padStart(2, "0");
const DAY_MS = 86_400_000;

/** The T-minus readout in the "Next up" hero: lit digits that acquire signal on load. */
export function HeroCountdown({ target }: { target: Date }) {
  const now = useNow();
  // Sized to the readout's container (cqw), so "999:23:59:59" always fits the panel.
  const size = "text-[min(12cqw,6.25rem)]";
  if (now === null) return <div className={`${size} h-[1.2em]`} />;
  const p = countdownParts(target, now);
  if (p.totalMs === 0) {
    return <p className={`readout numerals font-bold ${size} leading-none [font-stretch:75%]`}>Out now</p>;
  }
  const units = [
    { value: String(p.days), label: p.days === 1 ? "day" : "days" },
    { value: pad(p.hours), label: "hours" },
    { value: pad(p.minutes), label: "min" },
    { value: pad(p.seconds), label: "sec" },
  ];
  return (
    <div
      role="timer"
      aria-label={`${p.days} days, ${p.hours} hours, ${p.minutes} minutes to go`}
      className="flex items-start"
    >
      {units.map((u, i) => (
        <Fragment key={u.label}>
          {i > 0 && (
            <span aria-hidden className={`numerals ${size} leading-none text-pulse/30 px-[0.06em] [font-stretch:75%]`}>
              :
            </span>
          )}
          <div className="acquire flex flex-col" style={{ "--i": i } as React.CSSProperties}>
            <span className={`readout numerals font-bold ${size} leading-none [font-stretch:75%]`}>{u.value}</span>
            <span className="text-faint text-xs sm:text-sm mt-2">{u.label}</span>
          </div>
        </Fragment>
      ))}
    </div>
  );
}

/** Compact countdown for rows: "19d 22h 34m 35s". */
export function CardCountdown({ target }: { target: Date }) {
  const now = useNow();
  if (now === null) return <span className="numerals text-2xl">&nbsp;</span>;
  const p = countdownParts(target, now);
  if (p.totalMs === 0) return <span className="font-display font-semibold text-xl">Out now</span>;
  const parts: [string, string][] = [
    [String(p.days), "d"],
    [pad(p.hours), "h"],
    [pad(p.minutes), "m"],
    [pad(p.seconds), "s"],
  ];
  return (
    <span className="numerals font-semibold text-2xl leading-none whitespace-nowrap text-pulse [font-stretch:85%]" role="timer">
      {parts.map(([v, u]) => (
        <span key={u} className="mr-2 last:mr-0">
          {v}
          <span className="text-faint text-sm font-normal ml-0.5">{u}</span>
        </span>
      ))}
    </span>
  );
}

/**
 * Signal meter: 24 segments that light up as the release gets within six
 * months. A fuller meter means sooner.
 */
const METER_WINDOW_MS = 180 * DAY_MS;
const SEGMENTS = 24;

export function SignalMeter({ target, className = "" }: { target: Date; className?: string }) {
  const now = useNow();
  if (now === null) return <div className={`h-1.5 ${className}`} />;
  const remaining = Math.max(0, target.getTime() - now);
  const closeness = 1 - Math.min(1, remaining / METER_WINDOW_MS);
  const lit = remaining === 0 ? SEGMENTS : Math.max(1, Math.round(closeness * SEGMENTS));
  return (
    <div aria-hidden className={`flex gap-[3px] ${className}`}>
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 flex-1 rounded-[1px] ${
            i < lit ? "bg-pulse shadow-[0_0_6px_rgb(0_209_178/0.7)]" : "bg-white/10"
          }`}
        />
      ))}
    </div>
  );
}

/** Short relative label for lists: "in 12 days", "tomorrow", "Q3 2027". */
export function RelativeDate({ date, precision }: { date: string | null; precision: DatePrecision }) {
  const now = useNow();
  if (precision !== "day" || !date) return <>{formatRelease(date, precision)}</>;
  if (now === null) return null;
  const [y, m, d] = date.split("-").map(Number);
  const p = countdownParts(new Date(y, m - 1, d), now);
  if (p.totalMs === 0) return <>Out now</>;
  const days = Math.ceil(p.totalMs / DAY_MS);
  return <>{days === 1 ? "tomorrow" : `in ${days} days`}</>;
}
