import "server-only";
import { toLocalISODate } from "../dates";
import {
  normalizeMovie,
  normalizeTv,
  tmdbListResult,
  withPickedRelease,
  type TmdbListItem,
  type TmdbMovie,
  type TmdbTv,
} from "../tmdb-normalize";
import { normalizeTmdbDetails, type TmdbDetailsResponse } from "../details-normalize";
import type { ItemDetails, ReleaseItem, SearchResult } from "../types";
import { cached, HOUR } from "./cache";
import { tmdbToken } from "./env";
import { UpstreamError } from "./errors";

const BASE = "https://api.themoviedb.org/3";

async function tmdbGet<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const token = tmdbToken();
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { status_message?: string } | null;
    throw new UpstreamError("tmdb", res.status, body?.status_message ?? res.statusText);
  }
  return (await res.json()) as T;
}

export async function searchTmdb(query: string, type: "all" | "movie" | "tv"): Promise<SearchResult[]> {
  const today = toLocalISODate(new Date());
  const data = await cached(`tmdb:search:${type}:${query.toLowerCase()}`, HOUR, () =>
    tmdbGet<{ results: TmdbListItem[] }>(type === "all" ? "/search/multi" : `/search/${type}`, {
      query,
      include_adult: "false",
    }),
  );
  return data.results
    .map((r) => ({ r, t: (type === "all" ? r.media_type : type) as string | undefined }))
    .filter((x): x is { r: TmdbListItem; t: "movie" | "tv" } => x.t === "movie" || x.t === "tv")
    .slice(0, 14)
    .map(({ r, t }) => tmdbListResult(r, t, today));
}

/** Movie details carry every country's dates, so one cached response serves any region. */
export async function getMovie(id: string, region: string, fresh = false): Promise<ReleaseItem> {
  const movie = await cached(
    `tmdb:movie:${id}`,
    12 * HOUR,
    () => tmdbGet<TmdbMovie>(`/movie/${id}`, { append_to_response: "release_dates" }),
    fresh,
  );
  const now = new Date();
  return normalizeMovie(movie, region, toLocalISODate(now), now.toISOString());
}

export async function getTv(id: string, fresh = false): Promise<ReleaseItem> {
  const tv = await cached(`tmdb:tv:${id}`, 12 * HOUR, () => tmdbGet<TmdbTv>(`/tv/${id}`), fresh);
  const now = new Date();
  return normalizeTv(tv, toLocalISODate(now), now.toISOString());
}

/**
 * Popular movies opening in theaters in `region`. TMDB lists few local dates
 * for smaller markets (Morocco often has none), so when the region comes back
 * empty this falls back to worldwide upcoming releases and says so.
 */
export interface DiscoverPage {
  results: SearchResult[];
  /** Another page exists after this one. */
  hasMore: boolean;
}

/** TMDB list pages: 20 results each, at most 500 pages. */
interface TmdbPage {
  results: TmdbListItem[];
  page: number;
  total_pages: number;
}

const tmdbHasMore = (p: TmdbPage) => p.page < Math.min(p.total_pages, 500);

/**
 * List entries only carry TMDB's primary date, so each movie's date is
 * re-picked from its full details with the watchlist's rules (getMovie,
 * cached 12h and shared with the watchlist). Movies already out by that
 * pick are dropped; a failed lookup keeps the primary date.
 */
async function withWatchlistDates(list: TmdbListItem[], region: string, today: string): Promise<SearchResult[]> {
  const picked = await Promise.all(
    list.map(async (m) => {
      const listed = tmdbListResult(m, "movie", today);
      try {
        const item = await getMovie(String(m.id), region);
        return item.status === "released" ? null : withPickedRelease(listed, item);
      } catch {
        return listed;
      }
    }),
  );
  return picked.filter((r): r is SearchResult => r !== null);
}

/**
 * `page` counts from 1. Page 1 decides whether the region has local dates;
 * later pages pass that answer back as `worldwide` so they continue the
 * same list.
 */
export async function discoverMovies(
  region: string,
  page = 1,
  worldwide = false,
): Promise<DiscoverPage & { worldwide: boolean }> {
  const today = toLocalISODate(new Date());
  if (page === 1 || !worldwide) {
    const local = await cached(`tmdb:discover:movie:${region}:${today}:${page}`, 6 * HOUR, () =>
      tmdbGet<TmdbPage>("/discover/movie", {
        region,
      "primary_release_date.gte": today,
      "release_date.gte": today,
        with_release_type: "2|3",
        sort_by: "popularity.desc",
        include_adult: "false",
        page: String(page),
      }),
    );
    if (local.results.length || page > 1) {
      return {
        results: await withWatchlistDates(local.results, region, today),
        hasMore: tmdbHasMore(local),
        worldwide: false,
      };
    }
  }
  const world = await cached(`tmdb:discover:movie:world:${today}:${page}`, 6 * HOUR, () =>
    tmdbGet<TmdbPage>("/discover/movie", {
      "primary_release_date.gte": today,
      sort_by: "popularity.desc",
      include_adult: "false",
      page: String(page),
    }),
  );
  return { results: await withWatchlistDates(world.results, region, today), hasMore: tmdbHasMore(world), worldwide: true };
}

export async function discoverTv(page = 1): Promise<DiscoverPage> {
  const today = toLocalISODate(new Date());
  const data = await cached(`tmdb:discover:tv:${today}:${page}`, 6 * HOUR, () =>
    tmdbGet<TmdbPage>("/discover/tv", {
      "first_air_date.gte": today,
      sort_by: "popularity.desc",
      include_adult: "false",
      page: String(page),
    }),
  );
  return { results: data.results.map((t) => tmdbListResult(t, "tv", today)), hasMore: tmdbHasMore(data) };
}

/**
 * For the details panel: trailers, credits and watch providers in one call.
 * Cached apart from getMovie/getTv so refreshes stay light; providers are
 * per country, so one response serves any region.
 */
export async function tmdbDetails(type: "movie" | "tv", id: string, region: string): Promise<ItemDetails> {
  const credits = type === "tv" ? "aggregate_credits" : "credits";
  const r = await cached(`tmdb:details:${type}:${id}`, 12 * HOUR, () =>
    tmdbGet<TmdbDetailsResponse>(`/${type}/${id}`, { append_to_response: `videos,${credits},watch/providers` }),
  );
  return normalizeTmdbDetails(r, type, region);
}
