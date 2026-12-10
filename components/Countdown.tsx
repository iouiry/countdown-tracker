"use client";

import { Fragment, useState } from "react";
import { countdownParts, formatRelease, waitProgress } from "@/lib/dates";
import type { DatePrecision } from "@/lib/types";
import { useNow } from "./useNow";

const pad = (n: number) => String(n).padStart(2, "0");
const DAY_MS = 86_400_000;

/**
 * Film-leader dial on the red hero block: navy rings and crosshair, a navy
 * centre with the gold day count, and a gold arc showing how much of the wait
 * has passed since the title was added (`startMs`). The arc moves too slowly
 * to notice; nothing on the dial ticks.
 */
export function FilmLeader({ target, startMs }: { target: Date; startMs: number }) {
  const now = useNow();
  const box = "relative aspect-square w-52 sm:w-64 shrink-0";
  if (now === null) return <div className={box} />;
  const p = countdownParts(target, now);
  const done = p.totalMs === 0;
  const progress = done ? 1 : waitProgress(startMs, target, now);
  const sweep = progress * 360;
  const pct = Math.floor(progress * 100);
  const digits = String(p.days).length;
  return (
    <div
      className={`spin-in @container ${box}`}
      role="timer"
      aria-label={done ? "Out now" : `${p.days} days, ${p.hours} hours, ${p.minutes} minutes to go, ${pct}% of the wait done`}
      title={done ? undefined : `${pct}% of the wait done since you added it`}
    >
      <div className="leader-sweep absolute inset-[5%] rounded-full" style={{ "--sweep": `${sweep}deg` } as React.CSSProperties} />
      <div aria-hidden className="absolute inset-0 rounded-full border-2 border-paper-rule" />
      <div aria-hidden className="absolute inset-[5%] rounded-full border border-paper-rule" />
      <div aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-paper-rule" />
      <div aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-paper-rule" />
      <div className="absolute inset-[21%] rounded-full bg-paper grid place-items-center">
        <div className="text-center">
          <span
            className={`numerals block leading-[0.8] text-ink ${
              done ? "text-[17cqw]" : digits >= 3 ? "text-[21cqw]" : "text-[30cqw]"
            }`}
          >
            {done ? "Out" : p.days}
          </span>
          {!done && <span className="block mt-[2cqw] text-[5cqw] font-bold uppercase tracking-widest text-faint">{p.days === 1 ? "day" : "days"}</span>}
        </div>
      </div>
    </div>
  );
}

/** "62% of the wait done" under the dial, so the arc explains itself. */
export function WaitCaption({ target, startMs }: { target: Date; startMs: number }) {
  const now = useNow();
  if (now === null || countdownParts(target, now).totalMs === 0) return null;
  const pct = Math.floor(waitProgress(startMs, target, now) * 100);
  return (
    <p className="text-xs font-bold uppercase tracking-widest text-paper-muted" aria-hidden>
      {pct}% of the wait done
    </p>
  );
}

/** Hours : minutes : seconds next to the dial. */
export function HeroClock({ target }: { target: Date }) {
  const now = useNow();
  const size = "text-[min(17cqw,5.5rem)]";
  if (now === null) return <div className={`${size} h-[1.3em]`} />;
  const p = countdownParts(target, now);
  if (p.totalMs === 0) return null;
  const units = [
    { value: pad(p.hours), label: "hours" },
    { value: pad(p.minutes), label: "min" },
    { value: pad(p.seconds), label: "sec" },
  ];
  return (
    <div className="flex items-start" aria-hidden>
      {units.map((u, i) => (
        <Fragment key={u.label}>
          {i > 0 && <span className={`numerals ${size} leading-none text-paper-rule px-[0.05em]`}>:</span>}
          <div className="flex flex-col">
            <span className={`numerals ${size} leading-none text-paper`}>
              {u.value.split("").map((d, j) => (
                <RollingDigit key={j} value={d} />
              ))}
            </span>
            <span className="text-xs font-bold uppercase tracking-widest text-paper-muted mt-2">{u.label}</span>
          </div>
        </Fragment>
      ))}
    </div>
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
        <span key={u} className="mr-1.5 last:mr-0">
          {v}
          <span className="text-faint text-sm font-medium">{u}</span>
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
