import type { DatePrecision, ReleaseItem, ReleaseStatus } from "./types";

/**
 * All release-date math lives here. Release dates are calendar dates
 * ("YYYY-MM-DD") with a precision; a day-precision release counts down to
 * 00:00 local time on that day. Approximate dates never get a countdown.
 */

const DAY_MS = 86_400_000;

const pad2 = (n: number) => String(n).padStart(2, "0");

export function parseISODate(s: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

/** Local-time midnight at the start of the given calendar date. */
export function localMidnight(dateStr: string): Date | null {
  const p = parseISODate(dateStr);
  return p ? new Date(p.y, p.m - 1, p.d) : null;
}

/** Local calendar date of a Date, as "YYYY-MM-DD". */
export function toLocalISODate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Exclusive local-time end of the period the date falls in. */
export function periodEnd(dateStr: string, precision: DatePrecision): Date | null {
  const p = parseISODate(dateStr);
  if (!p || precision === "tba") return null;
  switch (precision) {
    case "day":
      return new Date(p.y, p.m - 1, p.d + 1);
    case "month":
      return new Date(p.y, p.m, 1);
    case "quarter": {
      const q = Math.floor((p.m - 1) / 3);
      return new Date(p.y, (q + 1) * 3, 1);
    }
    case "year":
      return new Date(p.y + 1, 0, 1);
  }
}

/** The instant to count down to, or null when the date is not precise. */
export function countdownTarget(item: Pick<ReleaseItem, "releaseDate" | "precision">): Date | null {
  if (item.precision !== "day" || !item.releaseDate) return null;
  return localMidnight(item.releaseDate);
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
}

export function countdownParts(target: Date, now: number): CountdownParts {
  const totalMs = Math.max(0, target.getTime() - now);
  const totalSeconds = Math.floor(totalMs / 1000);
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    totalMs,
  };
}

/**
 * Share of the wait already behind you, 0..1: from `startMs` (when the title
 * was added) to the release instant. 1 if it was added at or after release,
 * 0 if the start can't be read.
 */
export function waitProgress(startMs: number, target: Date, now: number): number {
  if (!Number.isFinite(startMs)) return 0;
  const span = target.getTime() - startMs;
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, (now - startMs) / span));
}

/** "July to September 2027": clearer than "Q3 2027". */
function quarterName(y: number, m: number): string {
  const first = Math.floor((m - 1) / 3) * 3;
  return `${MONTH_NAME.format(new Date(y, first, 1))} to ${MONTH_NAME.format(new Date(y, first + 2, 1))} ${y}`;
}

/** Human label for a release date at its precision. */
export function formatRelease(
  dateStr: string | null,
  precision: DatePrecision,
  locale?: string,
): string {
  if (!dateStr || precision === "tba") return "No date yet";
  const p = parseISODate(dateStr);
  if (!p) return "No date yet";
  const date = new Date(p.y, p.m - 1, p.d);
  switch (precision) {
    case "day":
      return new Intl.DateTimeFormat(locale, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(date);
    case "month":
      return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(date);
    case "quarter":
      return quarterName(p.y, p.m);
    case "year":
      return String(p.y);
  }
}

/** Status of a date relative to a calendar day ("YYYY-MM-DD"). */
export function statusOn(
  dateStr: string | null,
  precision: DatePrecision,
  todayISO: string,
): ReleaseStatus {
  if (!dateStr || precision === "tba") return "tba";
  const end = periodEnd(dateStr, precision);
  const today = localMidnight(todayISO);
  if (!end || !today) return "tba";
  if (precision === "day") return dateStr <= todayISO ? "released" : "upcoming";
  return end.getTime() <= today.getTime() ? "released" : "upcoming";
}

export type Horizon = "week" | "month" | "later" | "undated" | "released";

export const HORIZON_ORDER: Horizon[] = ["week", "month", "later", "undated", "released"];

export const HORIZON_TITLES: Record<Horizon, string> = {
  week: "This week",
  month: "Next 30 days",
  later: "Later",
  undated: "No date yet",
  released: "Out now",
};

/** Which watchlist group an item belongs to at a given instant. */
export function horizonOf(
  item: Pick<ReleaseItem, "releaseDate" | "precision" | "status">,
  now: number,
): Horizon {
  if (!item.releaseDate || item.precision === "tba") {
    return item.status === "released" ? "released" : "undated";
  }
  if (item.precision === "day") {
    const target = localMidnight(item.releaseDate);
    if (!target) return "undated";
    const diff = target.getTime() - now;
    if (diff <= 0) return "released";
    if (diff <= 7 * DAY_MS) return "week";
    if (diff <= 30 * DAY_MS) return "month";
    return "later";
  }
  const end = periodEnd(item.releaseDate, item.precision);
  if (end && end.getTime() <= now) return "released";
  return "later";
}

/** Only an exact date still ahead can lead the Next Up block (it needs a live clock). */
export function canLead(item: Pick<ReleaseItem, "releaseDate" | "precision" | "status">, now: number): boolean {
  return item.precision === "day" && horizonOf(item, now) !== "released";
}

/**
 * The Next Up item: the pinned one while it can lead (exact date, not out
 * yet), else the soonest that can. `sorted` is soonest-first.
 */
export function pickHero<T extends Pick<ReleaseItem, "key" | "releaseDate" | "precision" | "status">>(
  sorted: readonly T[],
  pinnedKey: string | null | undefined,
  now: number,
): { item: T; pinned: boolean } | undefined {
  const pinned = pinnedKey ? sorted.find((i) => i.key === pinnedKey) : undefined;
  if (pinned && canLead(pinned, now)) return { item: pinned, pinned: true };
  const soonest = sorted.find((i) => canLead(i, now));
  return soonest && { item: soonest, pinned: false };
}

/** Sort key: soonest first; approximate dates sort by the start of their period. */
export function sortValue(item: Pick<ReleaseItem, "releaseDate" | "precision">): number {
  if (!item.releaseDate || item.precision === "tba") return Number.POSITIVE_INFINITY;
  const t = localMidnight(item.releaseDate)?.getTime() ?? Number.POSITIVE_INFINITY;
  // Within the same start date, precise dates come before vague ones.
  return item.precision === "day" ? t : t + 1;
}

/** A stretch of the watchlist wall: "This week", "March", "Q3 2027", "No date yet"… */
export interface Period {
  key: string;
  title: string;
  /** Sorts periods; a vague one comes after the months it covers. */
  order: number;
}

const MONTH_NAME = new Intl.DateTimeFormat("en-US", { month: "long" });

/** The wall section an item belongs to: this week, then its month, quarter or year. */
export function periodOf(item: Pick<ReleaseItem, "releaseDate" | "precision" | "status">, now: number): Period {
  const horizon = horizonOf(item, now);
  if (horizon === "week") return { key: "week", title: HORIZON_TITLES.week, order: 0 };
  if (horizon === "undated") return { key: "undated", title: HORIZON_TITLES.undated, order: 1e6 };
  if (horizon === "released") return { key: "released", title: HORIZON_TITLES.released, order: 1e6 + 1 };
  const { y, m } = parseISODate(item.releaseDate!)!;
  if (item.precision === "year") return { key: `${y}`, title: `Sometime in ${y}`, order: y * 12 + 12.75 };
  if (item.precision === "quarter") {
    const q = Math.floor((m - 1) / 3) + 1;
    return { key: `${y}-Q${q}`, title: quarterName(y, m), order: y * 12 + q * 3 + 0.5 };
  }
  const name = MONTH_NAME.format(new Date(y, m - 1, 1));
  return {
    key: `${y}-${String(m).padStart(2, "0")}`,
    title: y === new Date(now).getFullYear() ? name : `${name} ${y}`,
    order: y * 12 + m,
  };
}

/** The next `count` calendar months, starting with the current one: "2027-01", … */
export function monthsAhead(now: number, count = 12): { key: string; y: number; m: number }[] {
  const d = new Date(now);
  return Array.from({ length: count }, (_, i) => {
    const month = new Date(d.getFullYear(), d.getMonth() + i, 1);
    const y = month.getFullYear();
    const m = month.getMonth() + 1;
    return { key: `${y}-${String(m).padStart(2, "0")}`, y, m };
  });
}
