"use client";

import { Fragment, useState } from "react";
import { countdownParts, formatRelease } from "@/lib/dates";
import type { DatePrecision } from "@/lib/types";
import { useNow } from "./useNow";

const pad = (n: number) => String(n).padStart(2, "0");

const HERO_UNITS = ["hours", "min", "sec"];

/** Hours, minutes and seconds beside the giant day count, each with its name under it. */
export function HeroClock({ target, tight = false }: { target: Date; /** Next to a 3-digit day count. */ tight?: boolean }) {
  const now = useNow();
  if (now === null) return null;
  const p = countdownParts(target, now);
  return (
    <span className={`numerals flex whitespace-nowrap leading-none sm:text-[min(3rem,9.5cqw)] ${tight ? "text-[min(2.25rem,8cqw)]" : "text-[min(2.25rem,9.5cqw)]"}`}>
      {[p.hours, p.minutes, p.seconds].map((n, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="px-[0.06em] opacity-60">:</span>}
          <span className="flex flex-col items-center">
            <span>
              {pad(n).split("").map((d, j) => (
                <RollingDigit key={j} value={d} />
              ))}
            </span>
            <span className="mt-1 font-sans text-[min(0.875rem,3.6cqw)] sm:text-base font-semibold tracking-normal">{HERO_UNITS[i]}</span>
          </span>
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

/** "04 hr 12 min 09 sec" for the rest of the countdown on a tile. */
export function HmsCountdown({ target, className = "" }: { target: Date; className?: string }) {
  const now = useNow();
  if (now === null) return null;
  const p = countdownParts(target, now);
  if (p.totalMs === 0) return null;
  const parts: [string, string][] = [
    [pad(p.hours), "hr"],
    [pad(p.minutes), "min"],
    [pad(p.seconds), "sec"],
  ];
  return (
    <span className={`numerals text-2xl leading-none whitespace-nowrap ${className}`} role="timer">
      {parts.map(([v, u]) => (
        <span key={u} className="mr-[0.4em] last:mr-0">
          {v}
          <span className="ml-[0.15em] font-sans text-[0.8em] font-medium tracking-normal">{u}</span>
        </span>
      ))}
    </span>
  );
}

/** "13 days 05 hr 39 min 52 sec", on one or two lines. */
export function FullCountdown({ target, className = "" }: { target: Date; className?: string }) {
  const now = useNow();
  if (now === null) return null;
  const { days, totalMs } = countdownParts(target, now);
  if (totalMs === 0) return null;
  return (
    <p className={`flex flex-wrap items-baseline gap-x-3 gap-y-1 ${className}`}>
      <span className="numerals text-4xl leading-none">
        {days}
        <span className="ml-1.5 font-sans text-lg font-bold tracking-normal">{days === 1 ? "day" : "days"}</span>
      </span>
      <HmsCountdown target={target} className="text-2xl" />
    </p>
  );
}

/** Short countdown for Coming soon: "13 days to go" (the same number your list shows), "Tomorrow", "2027". */
export function RelativeDate({ date, precision }: { date: string | null; precision: DatePrecision }) {
  const now = useNow();
  if (precision !== "day" || !date) return <>{formatRelease(date, precision)}</>;
  if (now === null) return null;
  const [y, m, d] = date.split("-").map(Number);
  const p = countdownParts(new Date(y, m - 1, d), now);
  if (p.totalMs === 0) return <>Out now</>;
  if (p.days === 0) return <>Tomorrow</>;
  return <>{p.days === 1 ? "1 day to go" : `${p.days} days to go`}</>;
}
