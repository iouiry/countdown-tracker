import { describe, expect, it } from "vitest";
import {
  countdownParts,
  countdownTarget,
  formatRelease,
  pickHero,
  horizonOf,
  localMidnight,
  periodEnd,
  sortValue,
  statusOn,
  waitProgress,
} from "@/lib/dates";

describe("timezone setup", () => {
  it("runs tests in America/New_York", () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("America/New_York");
  });
});

describe("localMidnight / countdownTarget", () => {
  it("targets 00:00 local time on the release day", () => {
    const d = localMidnight("2027-03-05")!;
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2027, 2, 5, 0, 0]);
  });

  it("only gives a countdown target for day precision", () => {
    expect(countdownTarget({ releaseDate: "2027-03-05", precision: "day" })).not.toBeNull();
    expect(countdownTarget({ releaseDate: "2027-03-01", precision: "month" })).toBeNull();
    expect(countdownTarget({ releaseDate: "2027-07-01", precision: "quarter" })).toBeNull();
    expect(countdownTarget({ releaseDate: null, precision: "tba" })).toBeNull();
  });

  it("returns null for malformed dates", () => {
    expect(localMidnight("soon")).toBeNull();
  });
});

describe("countdownParts", () => {
  it("splits the remaining time into units", () => {
    const now = new Date(2027, 0, 1, 0, 0, 0).getTime();
    const target = new Date(2027, 0, 3, 4, 5, 6); // no DST change in January
    expect(countdownParts(target, now)).toMatchObject({ days: 2, hours: 4, minutes: 5, seconds: 6 });
  });

  it("is zero, never negative, at and after the release instant", () => {
    const target = new Date(2027, 0, 1);
    expect(countdownParts(target, target.getTime()).totalMs).toBe(0);
    expect(countdownParts(target, target.getTime() + 5000)).toMatchObject({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalMs: 0,
    });
  });

  it("shows 1 second left just before release", () => {
    const target = new Date(2027, 0, 1);
    expect(countdownParts(target, target.getTime() - 1000)).toMatchObject({ days: 0, seconds: 1 });
  });

  it("measures real elapsed time across the spring-forward DST change", () => {
    // US DST starts 2027-03-14 at 02:00 local: that day only has 23 hours.
    const now = localMidnight("2027-03-14")!.getTime();
    const target = localMidnight("2027-03-15")!;
    expect(countdownParts(target, now)).toMatchObject({ days: 0, hours: 23, minutes: 0, seconds: 0 });
  });

  it("measures real elapsed time across the fall-back DST change", () => {
    // US DST ends 2027-11-07: that day has 25 hours.
    const now = localMidnight("2027-11-07")!.getTime();
    const target = localMidnight("2027-11-08")!;
    expect(countdownParts(target, now)).toMatchObject({ days: 1, hours: 1 });
  });
});

describe("formatRelease", () => {
  it("formats each precision", () => {
    expect(formatRelease("2027-03-05", "day", "en-US")).toBe("Fri, Mar 5, 2027");
    expect(formatRelease("2027-03-01", "month", "en-US")).toBe("March 2027");
    expect(formatRelease("2027-07-01", "quarter", "en-US")).toBe("July to September 2027");
    expect(formatRelease("2027-01-01", "year", "en-US")).toBe("2027");
    expect(formatRelease(null, "tba", "en-US")).toBe("No date yet");
    expect(formatRelease("2027-01-01", "tba", "en-US")).toBe("No date yet");
  });
});

describe("periodEnd", () => {
  it("returns the exclusive end of each period", () => {
    expect(periodEnd("2027-03-05", "day")).toEqual(new Date(2027, 2, 6));
    expect(periodEnd("2027-12-01", "month")).toEqual(new Date(2028, 0, 1));
    expect(periodEnd("2027-10-01", "quarter")).toEqual(new Date(2028, 0, 1));
    expect(periodEnd("2027-04-01", "quarter")).toEqual(new Date(2027, 6, 1));
    expect(periodEnd("2027-01-01", "year")).toEqual(new Date(2028, 0, 1));
    expect(periodEnd("2027-01-01", "tba")).toBeNull();
  });
});

describe("statusOn", () => {
  it("treats a day release as released from that day on", () => {
    expect(statusOn("2026-11-28", "day", "2026-11-28")).toBe("released");
    expect(statusOn("2026-11-29", "day", "2026-11-28")).toBe("upcoming");
  });
  it("keeps an approximate window upcoming until it ends", () => {
    expect(statusOn("2026-10-01", "quarter", "2026-11-28")).toBe("upcoming");
    expect(statusOn("2026-07-01", "quarter", "2026-11-28")).toBe("released");
  });
  it("is tba without a date", () => {
    expect(statusOn(null, "tba", "2026-11-28")).toBe("tba");
  });
});

describe("horizonOf", () => {
  const now = new Date(2026, 10, 28, 15, 0).getTime(); // Nov 28 2026, 3pm local
  const day = (releaseDate: string) => ({ releaseDate, precision: "day" as const, status: "upcoming" as const });

  it("groups exact dates by distance", () => {
    expect(horizonOf(day("2026-11-28"), now)).toBe("released");
    expect(horizonOf(day("2026-11-29"), now)).toBe("week");
    expect(horizonOf(day("2026-12-05"), now)).toBe("week");
    expect(horizonOf(day("2026-12-20"), now)).toBe("month");
    expect(horizonOf(day("2027-02-01"), now)).toBe("later");
  });

  it("never puts approximate dates in this week or next 30 days", () => {
    expect(horizonOf({ releaseDate: "2026-12-01", precision: "month", status: "upcoming" }, now)).toBe("later");
    expect(horizonOf({ releaseDate: "2026-10-01", precision: "quarter", status: "upcoming" }, now)).toBe("later");
    expect(horizonOf({ releaseDate: "2026-01-01", precision: "year", status: "upcoming" }, now)).toBe("later");
    expect(horizonOf({ releaseDate: "2026-07-01", precision: "quarter", status: "upcoming" }, now)).toBe("released");
  });

  it("separates undated from finished", () => {
    expect(horizonOf({ releaseDate: null, precision: "tba", status: "tba" }, now)).toBe("undated");
    expect(horizonOf({ releaseDate: null, precision: "tba", status: "released" }, now)).toBe("released");
  });
});

describe("sortValue", () => {
  it("sorts soonest first, exact before vague on the same start, TBA last", () => {
    const items = [
      { releaseDate: null, precision: "tba" as const },
      { releaseDate: "2027-03-01", precision: "month" as const },
      { releaseDate: "2027-03-01", precision: "day" as const },
      { releaseDate: "2027-01-10", precision: "day" as const },
    ];
    const sorted = [...items].sort((a, b) => sortValue(a) - sortValue(b));
    expect(sorted.map((i) => `${i.releaseDate}/${i.precision}`)).toEqual([
      "2027-01-10/day",
      "2027-03-01/day",
      "2027-03-01/month",
      "null/tba",
    ]);
  });
});

describe("waitProgress", () => {
  const start = new Date(2027, 0, 1).getTime();
  const target = new Date(2027, 0, 11); // a 10-day wait

  it("is the share of the wait already behind you", () => {
    expect(waitProgress(start, target, start)).toBe(0);
    expect(waitProgress(start, target, new Date(2027, 0, 6).getTime())).toBeCloseTo(0.5);
  });

  it("is clamped to 0..1", () => {
    expect(waitProgress(start, target, start - 1000)).toBe(0);
    expect(waitProgress(start, target, target.getTime() + 1000)).toBe(1);
  });

  it("is 1 when the title was added after (or at) its release instant", () => {
    expect(waitProgress(target.getTime(), target, target.getTime())).toBe(1);
  });

  it("is 0 when the start time can't be read", () => {
    expect(waitProgress(Number.NaN, target, start)).toBe(0);
  });
});

describe("pickHero", () => {
  const NOW = new Date(2026, 11, 8, 12).getTime();
  const item = (key: string, releaseDate: string | null, precision: "day" | "quarter" | "tba" = "day") => ({
    key,
    releaseDate,
    precision,
    status: "upcoming" as const,
  });
  const soon = item("game:rawg:1", "2026-12-11");
  const later = item("movie:tmdb:2", "2026-12-18");
  const vague = item("game:rawg:3", "2027-07-01", "quarter");
  const out = item("movie:tmdb:4", "2026-12-01");
  const sorted = [out, soon, later, vague];

  it("shows the soonest upcoming exact date when nothing is pinned", () => {
    expect(pickHero(sorted, null, NOW)).toEqual({ item: soon, pinned: false });
  });

  it("shows the pinned item even when another is sooner", () => {
    expect(pickHero(sorted, later.key, NOW)).toEqual({ item: later, pinned: true });
  });

  it("ignores a pin that can't lead: released, vague date, or no longer on the list", () => {
    expect(pickHero(sorted, out.key, NOW)).toEqual({ item: soon, pinned: false });
    expect(pickHero(sorted, vague.key, NOW)).toEqual({ item: soon, pinned: false });
    expect(pickHero(sorted, "movie:tmdb:999", NOW)).toEqual({ item: soon, pinned: false });
  });

  it("the pin falls back once its release day arrives", () => {
    const releaseDay = new Date(2026, 11, 18, 0, 0, 1).getTime();
    expect(pickHero([later], later.key, releaseDay)).toBeUndefined();
  });
});
