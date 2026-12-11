import { describe, expect, it } from "vitest";
import { isDiscoverSort, sortDiscover } from "@/lib/discover-sort";
import type { SearchResult } from "@/lib/types";

const r = (title: string, releaseDate: string | null): SearchResult => ({
  key: `movie:tmdb:${title}`,
  type: "movie",
  source: "tmdb",
  sourceId: title,
  title,
  posterUrl: null,
  releaseDate,
  precision: releaseDate ? "day" : "tba",
  subtitle: "Movie",
});

// In popularity order, as the API returns them.
const LIST = [r("Dune", "2026-12-18"), r("Zelda", null), r("Avatar", "2026-12-12"), r("Brave 2", "2027-06-01"), r("Cars 4", "2026-12-18")];
const titles = (list: SearchResult[]) => list.map((x) => x.title);

describe("sortDiscover", () => {
  it("keeps the API's popularity order for Most popular", () => {
    expect(sortDiscover(LIST, "popular")).toBe(LIST);
  });

  it("puts the closest release first, ties in popularity order, no date last", () => {
    expect(titles(sortDiscover(LIST, "soonest"))).toEqual(["Avatar", "Dune", "Cars 4", "Brave 2", "Zelda"]);
  });

  it("puts the furthest release first and still leaves undated titles last", () => {
    expect(titles(sortDiscover(LIST, "latest"))).toEqual(["Brave 2", "Dune", "Cars 4", "Avatar", "Zelda"]);
  });

  it("sorts titles A–Z, ignoring case and reading numbers as numbers", () => {
    const list = [r("b", null), r("Movie 10", null), r("A", null), r("Movie 9", null)];
    expect(titles(sortDiscover(list, "title"))).toEqual(["A", "b", "Movie 9", "Movie 10"]);
  });

  it("does not change the list it was given", () => {
    const copy = [...LIST];
    sortDiscover(LIST, "soonest");
    expect(LIST).toEqual(copy);
  });

  it("recognises valid sort names only", () => {
    expect(isDiscoverSort("soonest")).toBe(true);
    expect(isDiscoverSort("rating")).toBe(false);
  });
});
