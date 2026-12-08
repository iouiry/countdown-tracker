import "server-only";
import type { MediaType, ReleaseItem, SourceError } from "../types";
import { toSourceError } from "./errors";
import { getGame } from "./rawg";
import { readWatchlist, updateWatchlist } from "./storage";
import { currentRegion } from "./region";
import { getMovie, getTv } from "./tmdb";

export const REFRESH_AFTER_MS = 12 * 3_600_000;
/** How long a "date moved" highlight stays visible. */
const CHANGE_HIGHLIGHT_MS = 14 * 86_400_000;

/** `region` = country for movie dates (see currentRegion()). */
export function fetchItem(
  type: MediaType,
  sourceId: string,
  region: string,
  fresh = false,
): Promise<ReleaseItem> {
  switch (type) {
    case "movie":
      return getMovie(sourceId, region, fresh);
    case "tv":
      return getTv(sourceId, fresh);
    case "game":
      return getGame(sourceId, fresh);
  }
}

/** A movie whose date was picked for a different country than `region`. */
export const needsRegion = (item: ReleaseItem, region: string) =>
  item.type === "movie" && item.region !== region;

/** Saved before the hero scene existed: re-normalize to get backdrop + mood. */
export const needsScene = (item: ReleaseItem) => item.mood === undefined;

/**
 * Carry over user/meta fields and record a date change, if any. A movie
 * re-picked for another country is not a "date moved": its old date belonged
 * to a different country, so no change is recorded and old markers go.
 */
export function mergeRefreshed(old: ReleaseItem, fresh: ReleaseItem, nowMs: number): ReleaseItem {
  // Fresh data never carries the user's own fields: keep them from the saved item.
  const merged: ReleaseItem = { ...fresh, addedAt: old.addedAt, note: old.note, tags: old.tags };
  if (old.type === "movie" && old.region !== fresh.region) return merged;
  const moved = old.releaseDate !== fresh.releaseDate || old.precision !== fresh.precision;
  if (moved) {
    merged.previousReleaseDate = old.releaseDate;
    merged.previousPrecision = old.precision;
    merged.dateChangedAt = new Date(nowMs).toISOString();
  } else if (old.dateChangedAt && nowMs - Date.parse(old.dateChangedAt) < CHANGE_HIGHLIGHT_MS) {
    merged.previousReleaseDate = old.previousReleaseDate;
    merged.previousPrecision = old.previousPrecision;
    merged.dateChangedAt = old.dateChangedAt;
  }
  return merged;
}

export interface RefreshResult {
  items: ReleaseItem[];
  refreshed: number;
  changed: string[];
  errors: (SourceError & { key: string; title: string })[];
}

/**
 * Re-fetch watchlist items older than 12h (or all, with force). Movies picked
 * for another country are re-picked for the current one too, and items saved
 * before the hero scene get their backdrop + mood; both from cached details
 * when possible (those keep their lastCheckedAt).
 */
export async function refreshWatchlist(force: boolean): Promise<RefreshResult> {
  const nowMs = Date.now();
  const region = await currentRegion();
  const current = await readWatchlist();
  const isOld = (i: ReleaseItem) => force || nowMs - Date.parse(i.lastCheckedAt) > REFRESH_AFTER_MS;
  const stale = current.filter((i) => isOld(i) || needsRegion(i, region) || needsScene(i));

  const fresh = new Map<string, ReleaseItem>();
  const errors: RefreshResult["errors"] = [];
  // Sequential on purpose: gentle on TMDB, and RAWG has a monthly request quota.
  for (const item of stale) {
    try {
      const recheck = isOld(item);
      const f = await fetchItem(item.type, item.sourceId, region, recheck);
      fresh.set(item.key, recheck ? f : { ...f, lastCheckedAt: item.lastCheckedAt });
    } catch (e) {
      errors.push({ ...toSourceError(item.source, e), key: item.key, title: item.title });
    }
  }

  const changed: string[] = [];
  const items = fresh.size
    ? await updateWatchlist((latest) =>
        latest.map((old) => {
          const f = fresh.get(old.key);
          if (!f) return old;
          const merged = mergeRefreshed(old, f, nowMs);
          if (merged.dateChangedAt && merged.dateChangedAt === new Date(nowMs).toISOString()) {
            changed.push(old.key);
          }
          return merged;
        }),
      )
    : current;

  return { items, refreshed: fresh.size, changed, errors };
}
