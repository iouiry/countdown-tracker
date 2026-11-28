import "server-only";
import { toLocalISODate } from "../dates";
import { normalizeRawgGame, rawgListResult, type RawgGame } from "../rawg-normalize";
import type { ReleaseItem, SearchResult } from "../types";
import { cached, HOUR } from "./cache";
import { rawgKey } from "./env";
import { UpstreamError } from "./errors";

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
  return data.results.map((g) => rawgListResult(g, today));
}

export async function getGame(id: string, fresh = false): Promise<ReleaseItem> {
  const game = await cached(`rawg:game:${id}`, 12 * HOUR, () => rawgGet<RawgGame>(`/games/${id}`), fresh);
  const now = new Date();
  return normalizeRawgGame(game, toLocalISODate(now), now.toISOString());
}

/** Upcoming games in the next 12 months, most-wishlisted first. */
export async function discoverGames(): Promise<SearchResult[]> {
  const now = new Date();
  const today = toLocalISODate(now);
  const inAYear = toLocalISODate(new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()));
  const data = await cached(`rawg:discover:${today}`, 6 * HOUR, () =>
    rawgGet<{ results: RawgGame[] }>("/games", {
      dates: `${today},${inAYear}`,
      ordering: "-added",
      page_size: "30",
    }),
  );
  return data.results.map((g) => rawgListResult(g, today));
}
