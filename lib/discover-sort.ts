import type { SearchResult } from "./types";

/**
 * Sorting on Discover. TMDB and RAWG can sort by date themselves, but then
 * the list fills with obscure titles (zero-popularity TV, unknown films), so
 * Discover always fetches the popular lists and sorts what it has loaded.
 */
export type DiscoverSort = "popular" | "soonest" | "latest" | "title";

export const DISCOVER_SORTS: { value: DiscoverSort; label: string }[] = [
  { value: "popular", label: "Most popular" },
  { value: "soonest", label: "Soonest first" },
  { value: "latest", label: "Furthest away first" },
  { value: "title", label: "By name, A to Z" },
];

/** How many popular titles to load before a sort other than "popular" is applied. */
export const SORT_POOL = 60;

export function isDiscoverSort(v: unknown): v is DiscoverSort {
  return DISCOVER_SORTS.some((s) => s.value === v);
}

/**
 * A sorted copy. Dates are "YYYY-MM-DD" (month/quarter/year precision uses
 * the first day of the period), so they compare as strings. Titles with no
 * date (TBA) go last either way. The sort is stable: ties keep popularity order.
 */
export function sortDiscover(results: SearchResult[], sort: DiscoverSort): SearchResult[] {
  if (sort === "popular") return results;
  const list = [...results];
  if (sort === "title") {
    return list.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base", numeric: true }));
  }
  const dir = sort === "soonest" ? 1 : -1;
  return list.sort((a, b) => {
    if (a.releaseDate === b.releaseDate) return 0;
    if (a.releaseDate === null) return 1;
    if (b.releaseDate === null) return -1;
    return a.releaseDate < b.releaseDate ? -dir : dir;
  });
}
