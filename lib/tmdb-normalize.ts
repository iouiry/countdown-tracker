import { statusOn } from "./dates";
import { pickMood } from "./mood";
import { itemKey, type ReleaseItem, type SearchResult } from "./types";

/** Minimal shapes of the TMDB v3 responses we use. */
export interface TmdbReleaseDate {
  release_date: string;
  type: number; // 1 Premiere, 2 Theatrical (limited), 3 Theatrical, 4 Digital, 5 Physical, 6 TV
  note?: string;
}

export interface TmdbMovie {
  id: number;
  title: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genres?: TmdbGenre[];
  release_date?: string;
  status?: string;
  release_dates?: {
    results: { iso_3166_1: string; release_dates: TmdbReleaseDate[] }[];
  };
}

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbEpisode {
  air_date?: string | null;
  episode_number: number;
  season_number: number;
  name?: string;
}

export interface TmdbTv {
  id: number;
  name: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genres?: TmdbGenre[];
  first_air_date?: string;
  last_air_date?: string | null;
  status?: string; // "Returning Series" | "Planned" | "In Production" | "Ended" | "Canceled" | "Pilot"
  next_episode_to_air?: TmdbEpisode | null;
}

export interface TmdbListItem {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  poster_path?: string | null;
  release_date?: string;
  first_air_date?: string;
}

const IMG_BASE = "https://image.tmdb.org/t/p/w342";

export function tmdbPoster(path?: string | null): string | null {
  return path ? `${IMG_BASE}${path}` : null;
}

/** Wide enough for the hero's scene half without being a full-size download. */
export function tmdbBackdrop(path?: string | null): string | null {
  return path ? `https://image.tmdb.org/t/p/w1280${path}` : null;
}

const genreNames = (genres?: TmdbGenre[]) => (genres ?? []).map((g) => g.name);

const dateOnly = (s?: string | null) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);
const pad2 = (n: number) => String(n).padStart(2, "0");

function earliestOfType(entries: TmdbReleaseDate[], type: number): string | null {
  const dates = entries
    .filter((e) => e.type === type)
    .map((e) => dateOnly(e.release_date))
    .filter((d): d is string => d !== null)
    .sort();
  return dates[0] ?? null;
}

/** TMDB's best-kept country data: the stand-in when a country has no dates. */
export const REFERENCE_REGION = "US";

/**
 * One country's release a fan cares about: the wide theatrical date (falling
 * back to limited); once that has passed and a digital release is still
 * ahead, the digital date instead. null when the country has neither.
 */
function pickRelease(
  movie: TmdbMovie,
  country: string,
  todayISO: string,
): { date: string; label: string } | null {
  const entries =
    movie.release_dates?.results.find((r) => r.iso_3166_1 === country)?.release_dates ?? [];
  const theatrical = earliestOfType(entries, 3) ?? earliestOfType(entries, 2);
  const digital = earliestOfType(entries, 4);
  if (theatrical && !(theatrical <= todayISO && digital && digital > todayISO)) {
    return { date: theatrical, label: `In theaters (${country})` };
  }
  if (digital) return { date: digital, label: `Digital release (${country})` };
  return null;
}

/**
 * The release for `region`. TMDB lists few local dates outside big markets
 * (Morocco rarely has any), so then the US date stands in, labelled as such;
 * TMDB's primary `release_date` is the last resort, since it can come from
 * one stray country entry.
 */
export function normalizeMovie(
  movie: TmdbMovie,
  region: string,
  todayISO: string,
  nowISO: string,
): ReleaseItem {
  let releaseDate: string | null = null;
  let releaseLabel = "Release date not announced";

  const local = pickRelease(movie, region, todayISO);
  const standIn = local || region === REFERENCE_REGION ? null : pickRelease(movie, REFERENCE_REGION, todayISO);
  if (local) {
    releaseDate = local.date;
    releaseLabel = local.label;
  } else if (standIn) {
    releaseDate = standIn.date;
    releaseLabel = `${standIn.label} · no ${region} date yet`;
  } else if (dateOnly(movie.release_date)) {
    releaseDate = dateOnly(movie.release_date);
    releaseLabel = `Release date · no ${region} date yet`;
  }

  const precision = releaseDate ? "day" : "tba";
  return {
    key: itemKey("movie", "tmdb", movie.id),
    type: "movie",
    source: "tmdb",
    sourceId: String(movie.id),
    title: movie.title,
    posterUrl: tmdbPoster(movie.poster_path),
    releaseDate,
    precision,
    releaseLabel,
    status: statusOn(releaseDate, precision, todayISO),
    region,
    overview: movie.overview || undefined,
    backdropUrl: tmdbBackdrop(movie.backdrop_path),
    mood: pickMood(genreNames(movie.genres)),
    addedAt: nowISO,
    lastCheckedAt: nowISO,
  };
}

function episodeLabel(ep: TmdbEpisode): string {
  if (ep.episode_number === 1) {
    return ep.season_number <= 1 ? "Series premiere" : `Season ${ep.season_number} premiere`;
  }
  return `Next episode S${pad2(ep.season_number)}E${pad2(ep.episode_number)}`;
}

/** Count down to the next episode or premiere; ended shows are marked released. */
export function normalizeTv(tv: TmdbTv, todayISO: string, nowISO: string): ReleaseItem {
  let releaseDate: string | null = null;
  let releaseLabel: string;
  let ended = false;

  const nextDate = dateOnly(tv.next_episode_to_air?.air_date);
  const firstAir = dateOnly(tv.first_air_date);

  if (tv.next_episode_to_air && nextDate) {
    releaseDate = nextDate;
    releaseLabel = episodeLabel(tv.next_episode_to_air);
  } else if (firstAir && firstAir > todayISO) {
    releaseDate = firstAir;
    releaseLabel = "Series premiere";
  } else if (tv.status === "Ended" || tv.status === "Canceled") {
    ended = true;
    releaseDate = dateOnly(tv.last_air_date);
    releaseLabel = tv.status === "Canceled" ? "Canceled" : "Series ended";
  } else if (tv.status === "Returning Series") {
    releaseLabel = "Next season not dated yet";
  } else {
    releaseLabel = "Premiere not dated yet";
  }

  const precision = releaseDate ? "day" : "tba";
  return {
    key: itemKey("tv", "tmdb", tv.id),
    type: "tv",
    source: "tmdb",
    sourceId: String(tv.id),
    title: tv.name,
    posterUrl: tmdbPoster(tv.poster_path),
    releaseDate,
    precision,
    releaseLabel,
    status: ended ? "released" : statusOn(releaseDate, precision, todayISO),
    overview: tv.overview || undefined,
    backdropUrl: tmdbBackdrop(tv.backdrop_path),
    mood: pickMood(genreNames(tv.genres)),
    addedAt: nowISO,
    lastCheckedAt: nowISO,
  };
}

/** Normalize a /search/multi, /movie/upcoming or /discover/tv list entry. */
export function tmdbListResult(
  r: TmdbListItem,
  type: "movie" | "tv",
  todayISO: string,
): SearchResult {
  const date = dateOnly(type === "movie" ? r.release_date : r.first_air_date);
  const year = date?.slice(0, 4);
  let subtitle: string;
  if (type === "movie") {
    subtitle = year ? `Movie, ${year}` : "Movie";
  } else if (date && date > todayISO) {
    subtitle = `TV series, premieres ${year}`;
  } else {
    subtitle = year ? `TV series since ${year}` : "TV series";
  }
  return {
    key: itemKey(type, "tmdb", r.id),
    type,
    source: "tmdb",
    sourceId: String(r.id),
    title: (type === "movie" ? r.title : r.name) ?? "Untitled",
    posterUrl: tmdbPoster(r.poster_path),
    releaseDate: date,
    precision: date ? "day" : "tba",
    subtitle,
  };
}

/**
 * A list entry carries only TMDB's primary `release_date`, which can differ
 * from the date the watchlist picks for the user's country. Discover takes
 * the date from the full movie (normalizeMovie) so both pages agree.
 */
export function withPickedRelease(result: SearchResult, item: ReleaseItem): SearchResult {
  return { ...result, releaseDate: item.releaseDate, precision: item.precision };
}
