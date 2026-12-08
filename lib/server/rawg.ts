import "server-only";
import { toLocalISODate } from "../dates";
import { normalizeRawgGame, rawgListResult, type RawgGame } from "../rawg-normalize";
import {
  normalizeRawgDetails,
  type RawgDetailsGame,
  type RawgMovie,
  type RawgStoreLink,
} from "../details-normalize";
import type { ItemDetails, ReleaseItem, SearchResult } from "../types";
import { cached, HOUR } from "./cache";
import { rawgKey } from "./env";
import { UpstreamError } from "./errors";
import { withIgdbCovers } from "./igdb";

/**
 * RAWG free tier: 20,000 requests/month, personal use, and every page that
 * shows RAWG data must link back to RAWG (see the footer in app/layout.tsx).
 */
const BASE = "https://api.rawg.io/api";

async function rawgGet<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(BASE + path);
  url.searchParams.set("key", rawgKey());
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string; detail?: string } | null;
    const detail = body?.error ?? body?.detail ?? res.statusText;
    throw new UpstreamError(
      "rawg",
      res.status,
      res.status === 401 ? `${detail}. Check RAWG_API_KEY.` : detail,
    );
  }
  return (await res.json()) as T;
}

export async function searchRawg(query: string): Promise<SearchResult[]> {
  const today = toLocalISODate(new Date());
  const data = await cached(`rawg:search:${query.toLowerCase()}`, HOUR, () =>
    rawgGet<{ results: RawgGame[] }>("/games", {
      search: query,
      search_precise: "true",
      page_size: "12",
    }),
  );
  return withIgdbCovers(data.results.map((g) => ({ item: rawgListResult(g, today), query: coverQuery(g) })));
}

/** What IGDB needs to find this game's box art. */
function coverQuery(g: RawgGame) {
  const year = g.released && /^\d{4}/.test(g.released) ? Number(g.released.slice(0, 4)) : null;
  return { slug: g.slug ?? "", name: g.name, year };
}

export async function getGame(id: string, fresh = false): Promise<ReleaseItem> {
  const game = await cached(`rawg:game:${id}`, 12 * HOUR, () => rawgGet<RawgGame>(`/games/${id}`), fresh);
  const now = new Date();
  const item = normalizeRawgGame(game, toLocalISODate(now), now.toISOString());
  const [withCover] = await withIgdbCovers([{ item, query: coverQuery(game) }], true);
  return withCover;
}

/** Upcoming games in the next 12 months, most-wishlisted first. */
export async function discoverGames(page = 1): Promise<{ results: SearchResult[]; hasMore: boolean }> {
  const now = new Date();
  const today = toLocalISODate(now);
  const inAYear = toLocalISODate(new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()));
  const data = await cached(`rawg:discover:${today}:${page}`, 6 * HOUR, () =>
    rawgGet<{ results: RawgGame[]; next: string | null }>("/games", {
      dates: `${today},${inAYear}`,
      ordering: "-added",
      page_size: "30",
      page: String(page),
    }),
  );
  const results = await withIgdbCovers(data.results.map((g) => ({ item: rawgListResult(g, today), query: coverQuery(g) })));
  return { results, hasMore: !!data.next };
}

/**
 * For the details panel: the game (shared with getGame's cache), its store
 * links and RAWG's trailer clips. Three requests on a cold cache, then 12h.
 */
export async function rawgDetails(id: string): Promise<ItemDetails> {
  const [game, movies, stores] = await Promise.all([
    cached(`rawg:game:${id}`, 12 * HOUR, () => rawgGet<RawgGame>(`/games/${id}`)) as Promise<RawgDetailsGame>,
    cached(`rawg:movies:${id}`, 12 * HOUR, () => rawgGet<{ results: RawgMovie[] }>(`/games/${id}/movies`)),
    cached(`rawg:stores:${id}`, 12 * HOUR, () => rawgGet<{ results: RawgStoreLink[] }>(`/games/${id}/stores`)),
  ]);
  return normalizeRawgDetails(game, movies.results ?? [], stores.results ?? []);
}
