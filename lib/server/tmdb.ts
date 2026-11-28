import "server-only";
import { toLocalISODate } from "../dates";
import {
  normalizeMovie,
  normalizeTv,
  tmdbListResult,
  type TmdbListItem,
  type TmdbMovie,
  type TmdbTv,
} from "../tmdb-normalize";
import type { ReleaseItem, SearchResult } from "../types";
import { cached, HOUR } from "./cache";
import { region, tmdbToken } from "./env";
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

export async function getMovie(id: string, fresh = false): Promise<ReleaseItem> {
  const movie = await cached(
    `tmdb:movie:${id}`,
    12 * HOUR,
    () => tmdbGet<TmdbMovie>(`/movie/${id}`, { append_to_response: "release_dates" }),
    fresh,
  );
  const now = new Date();
  return normalizeMovie(movie, region(), toLocalISODate(now), now.toISOString());
}

export async function getTv(id: string, fresh = false): Promise<ReleaseItem> {
  const tv = await cached(`tmdb:tv:${id}`, 12 * HOUR, () => tmdbGet<TmdbTv>(`/tv/${id}`), fresh);
  const now = new Date();
  return normalizeTv(tv, toLocalISODate(now), now.toISOString());
}

export async function discoverMovies(): Promise<SearchResult[]> {
  const today = toLocalISODate(new Date());
  const r = region();
  const data = await cached(`tmdb:discover:movie:${r}:${today}`, 6 * HOUR, () =>
    tmdbGet<{ results: TmdbListItem[] }>("/discover/movie", {
      region: r,
      "primary_release_date.gte": today,
      "release_date.gte": today,
      with_release_type: "2|3",
      sort_by: "popularity.desc",
      include_adult: "false",
    }),
  );
  return data.results.map((m) => tmdbListResult(m, "movie", today));
}

export async function discoverTv(): Promise<SearchResult[]> {
  const today = toLocalISODate(new Date());
  const data = await cached(`tmdb:discover:tv:${today}`, 6 * HOUR, () =>
    tmdbGet<{ results: TmdbListItem[] }>("/discover/tv", {
      "first_air_date.gte": today,
      sort_by: "popularity.desc",
      include_adult: "false",
    }),
  );
  return data.results.map((t) => tmdbListResult(t, "tv", today));
}
