import { describe, expect, it } from "vitest";
import { monthsAhead, periodOf } from "@/lib/dates";
import type { DatePrecision, ReleaseStatus } from "@/lib/types";

const NOW = new Date(2027, 0, 1, 18).getTime();
const p = (releaseDate: string | null, precision: DatePrecision = "day", status: ReleaseStatus = "upcoming") =>
  periodOf({ releaseDate, precision, status }, NOW);

describe("periodOf", () => {
  it("keeps the next seven days together, even across a month", () => {
    expect(p("2027-01-06").key).toBe("week");
    const eve = new Date(2027, 0, 29).getTime();
    expect(periodOf({ releaseDate: "2027-02-02", precision: "day", status: "upcoming" }, eve).key).toBe("week");
  });

  it("names a month, with the year only when it isn't this year", () => {
    expect(p("2027-01-20")).toMatchObject({ key: "2027-01", title: "January" });
    expect(p("2028-03-02")).toMatchObject({ key: "2028-03", title: "March 2028" });
  });

  it("puts a month-only date with the exact dates of that month", () => {
    expect(p("2027-05-01", "month").key).toBe(p("2027-05-20").key);
  });

  it("puts a vague date after the months it covers and before the next one", () => {
    expect(p("2027-07-01", "quarter").title).toBe("July to September 2027");
    expect(p("2027-07-01", "quarter").order).toBeGreaterThan(p("2027-09-30").order);
    expect(p("2027-07-01", "quarter").order).toBeLessThan(p("2027-10-01").order);
    expect(p("2027-01-01", "year").title).toBe("Sometime in 2027");
    expect(p("2027-01-01", "year").order).toBeGreaterThan(p("2027-10-01", "quarter").order);
    expect(p("2027-01-01", "year").order).toBeLessThan(p("2028-01-15").order);
  });

  it("ends with undated, then released", () => {
    expect(p(null, "tba", "tba").order).toBeGreaterThan(p("2031-01-01").order);
    expect(p("2026-12-20", "day", "released").order).toBeGreaterThan(p(null, "tba", "tba").order);
  });
});

describe("monthsAhead", () => {
  it("starts with this month and rolls over the year", () => {
    const months = monthsAhead(new Date(2027, 10, 30).getTime(), 3).map((m) => m.key);
    expect(months).toEqual(["2027-11", "2027-12", "2028-01"]);
  });
});
