import type { Mood } from "./mood";

export type MediaType = "movie" | "tv" | "game";
export type Source = "tmdb" | "rawg";
export type DatePrecision = "day" | "month" | "quarter" | "year" | "tba";
export type ReleaseStatus = "upcoming" | "released" | "tba";

/** A title on the watchlist, normalized from any source. */
export interface ReleaseItem {
  key: string; // `${type}:${source}:${sourceId}`
  type: MediaType;
  source: Source;
  sourceId: string;
  title: string;
  posterUrl: string | null;
  /**
   * Calendar date "YYYY-MM-DD" (no time, no timezone). For month/quarter/year
   * precision it is the first day of that period. null when TBA.
   */
  releaseDate: string | null;
  precision: DatePrecision;
  /** What the date refers to, e.g. "In theaters (US)", "Season 3 premiere", "PS5, PC". */
  releaseLabel: string;
  status: ReleaseStatus;
  /** Movies only: the country (ISO 3166-1) the date was picked for. */
  region?: string;
  overview?: string;
  /** Wide artwork for the hero's moving scene (TMDB backdrop / RAWG art). */
  backdropUrl?: string | null;
  /** The hero's background effect, from the title's genres (lib/mood.ts). */
  mood?: Mood;
  addedAt: string; // ISO timestamp
  lastCheckedAt: string; // ISO timestamp
  /** Set when a refresh detected that the release date moved. */
  previousReleaseDate?: string | null;
  previousPrecision?: DatePrecision;
  dateChangedAt?: string;
}

/** A lightweight search / discover hit. Full details are fetched when added. */
export interface SearchResult {
  key: string;
  type: MediaType;
  source: Source;
  sourceId: string;
  title: string;
  posterUrl: string | null;
  releaseDate: string | null;
  precision: DatePrecision;
  subtitle: string;
}

export interface SourceError {
  source: Source;
  kind: "missing_keys" | "upstream";
  message: string;
}

export interface KeyStatus {
  tmdb: boolean;
  rawg: boolean;
  region: string;
  /** Watchlist key pinned to the Next Up block (null = the soonest). Only from /api/status. */
  pinnedKey?: string | null;
}

export function itemKey(type: MediaType, source: Source, sourceId: string | number): string {
  return `${type}:${source}:${sourceId}`;
}

export function sourceFor(type: MediaType): Source {
  return type === "game" ? "rawg" : "tmdb";
}
