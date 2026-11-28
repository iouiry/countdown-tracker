import "server-only";
import type { MediaType, ReleaseItem, SourceError } from "../types";
import { toSourceError } from "./errors";
import { getGame } from "./rawg";
import { readWatchlist, updateWatchlist } from "./storage";
import { getMovie, getTv } from "./tmdb";

export const REFRESH_AFTER_MS = 12 * 3_600_000;
/** How long a "date moved" highlight stays visible. */
const CHANGE_HIGHLIGHT_MS = 14 * 86_400_000;

export function fetchItem(type: MediaType, sourceId: string, fresh = false): Promise<ReleaseItem> {
  switch (type) {
    case "movie":
      return getMovie(sourceId, fresh);
    case "tv":
      return getTv(sourceId, fresh);
    case "game":
      return getGame(sourceId, fresh);
  }
}

/** Carry over user/meta fields and record a date change, if any. */
export function mergeRefreshed(old: ReleaseItem, fresh: ReleaseItem, nowMs: number): ReleaseItem {
  const merged: ReleaseItem = { ...fresh, addedAt: old.addedAt };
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

/** Re-fetch watchlist items older than 12h (or all, with force). */
export async function refreshWatchlist(force: boolean): Promise<RefreshResult> {
  const nowMs = Date.now();
  const current = await readWatchlist();
  const stale = current.filter(
    (i) => force || nowMs - Date.parse(i.lastCheckedAt) > REFRESH_AFTER_MS,
  );

  const fresh = new Map<string, ReleaseItem>();
  const errors: RefreshResult["errors"] = [];
  // Sequential on purpose: gentle on TMDB, and RAWG has a monthly request quota.
  for (const item of stale) {
    try {
      fresh.set(item.key, await fetchItem(item.type, item.sourceId, true));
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
