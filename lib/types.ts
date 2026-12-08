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
  /** Your own note ("Book IMAX seats"), see lib/notes.ts. */
  note?: string;
  /** Your own tags ("Cinema", "Pre-order"), see lib/notes.ts. */
  tags?: string[];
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

/** A video the details panel can play. */
export type Trailer =
  | { kind: "youtube"; youtubeKey: string; name: string }
  | { kind: "file"; url: string; posterUrl: string | null; name: string };

export interface WatchProvider {
  name: string;
  logoUrl: string | null;
}

/** Where a movie or show can be watched in one country (TMDB, data by JustWatch). */
export interface WatchOptions {
  region: string;
  /** TMDB's page for the title's watch options in that country. */
  link: string | null;
  stream: WatchProvider[];
  free: WatchProvider[];
  rent: WatchProvider[];
  buy: WatchProvider[];
}

export interface CastMember {
  name: string;
  character: string | null;
  photoUrl: string | null;
}

/** Everything the details panel shows beyond the watchlist item itself. */
export interface ItemDetails {
  key: string;
  type: MediaType;
  title: string;
  tagline: string | null;
  overview: string | null;
  genres: string[];
  /** Movies: runtime; TV: typical episode length. */
  runtimeMinutes: number | null;
  /** "Directed by", "Created by", "Developer", "Publisher", each with names. */
  credits: { label: string; names: string[] }[];
  cast: CastMember[];
  trailer: Trailer | null;
  /** A YouTube search for more trailers (always set, so games without one still get a way to watch). */
  trailerSearchUrl: string;
  /** Movies and TV: streaming / rent / buy in the chosen country (null = none listed). */
  watch: WatchOptions | null;
  /** Movies and TV: the country the watch options are for. */
  region: string | null;
  /** TV: the networks it airs on, e.g. HBO. */
  networks: string[];
  /** Games: where to buy it. */
  stores: { name: string; url: string }[];
  homepage: string | null;
  /** The title's page on TMDB or RAWG. */
  sourceUrl: string;
}
