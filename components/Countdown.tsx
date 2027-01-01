"use client";

import { Fragment, useState } from "react";
import { countdownParts, formatRelease } from "@/lib/dates";
import type { DatePrecision } from "@/lib/types";
import { useNow } from "./useNow";

const pad = (n: number) => String(n).padStart(2, "0");
const DAY_MS = 86_400_000;

/** Hours, minutes and seconds beside the giant day count. */
export function HeroClock({ target }: { target: Date }) {
  const now = useNow();
  if (now === null) return null;
  const p = countdownParts(target, now);
  return (
    <span className="numerals flex text-3xl sm:text-5xl leading-none">
      {[p.hours, p.minutes, p.seconds].map((n, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="px-[0.06em] opacity-60">:</span>}
          {pad(n).split("").map((d, j) => (
            <RollingDigit key={j} value={d} />
          ))}
        </Fragment>
      ))}
    </span>
  );
}

/**
 * One digit of the Next Up clock. When it changes, the new digit rolls in
 * from above while the old one drops out (CSS: .digit-in / .digit-out).
 * Keyed by the value, so each change remounts and replays the roll.
 */
function RollingDigit({ value }: { value: string }) {
  const [shown, setShown] = useState(value);
  const [previous, setPrevious] = useState<string | null>(null);
  if (shown !== value) {
    // Adjusting state while rendering: React re-renders before painting.
    setPrevious(shown);
    setShown(value);
  }
  return (
    <span className="digit">
      {previous !== null && (
        <span key={`out-${value}`} className="digit-out" aria-hidden>
          {previous}
        </span>
      )}
      <span key={`in-${value}`} className={previous !== null ? "digit-in" : undefined}>
        {value}
      </span>
    </span>
  );
}

/** "04h 12m 09s" for the rest of the countdown on a tile. */
export function HmsCountdown({ target, className = "" }: { target: Date; className?: string }) {
  const now = useNow();
  if (now === null) return null;
  const p = countdownParts(target, now);
  if (p.totalMs === 0) return null;
  const parts: [string, string][] = [
    [pad(p.hours), "h"],
    [pad(p.minutes), "m"],
    [pad(p.seconds), "s"],
  ];
  return (
    <span className={`numerals text-2xl leading-none whitespace-nowrap ${className}`} role="timer">
      {parts.map(([v, u]) => (
        <span key={u} className="mr-[0.25em] last:mr-0">
          {v}
          <span className="text-faint text-[0.8em] font-medium">{u}</span>
        </span>
      ))}
    </span>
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
