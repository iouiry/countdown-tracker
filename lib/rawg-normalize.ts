import { sortValue, statusOn } from "./dates";
import { pickMood } from "./mood";
import { itemKey, type DatePrecision, type ReleaseItem, type SearchResult } from "./types";

/** Minimal shapes of the RAWG API responses we use (https://api.rawg.io/docs/). */
export interface RawgPlatformEntry {
  platform: { id: number; slug?: string; name: string };
  released_at?: string | null;
}

export interface RawgGame {
  id: number;
  slug?: string;
  name: string;
  released?: string | null; // "YYYY-MM-DD"
  tba?: boolean;
  background_image?: string | null;
  background_image_additional?: string | null;
  genres?: { slug: string; name?: string }[] | null;
  tags?: { slug: string; name?: string; language?: string }[] | null;
  description_raw?: string;
  description?: string; // HTML
  platforms?: RawgPlatformEntry[] | null;
}

/**
 * RAWG only has landscape art. Its media CDN can crop server-side, which keeps
 * downloads small; the Poster component falls back to the original URL if the
 * crop URL ever fails.
 */
export function rawgPoster(url?: string | null): string | null {
  if (!url) return null;
  return url.replace("/media/games/", "/media/crop/600/400/games/");
}

const SHORT_PLATFORM: Record<string, string> = {
  "PlayStation 5": "PS5",
  "PlayStation 4": "PS4",
  "Xbox Series S/X": "Xbox Series X|S",
  "Nintendo Switch": "Switch",
  "Nintendo Switch 2": "Switch 2",
  "Xbox One": "Xbox One",
};

const shortName = (name: string) => SHORT_PLATFORM[name] ?? name;

function platformLabel(names: string[]): string {
  const unique = [...new Set(names.map(shortName))];
  if (unique.length <= 4) return unique.join(", ");
  return `${unique.slice(0, 4).join(", ")} +${unique.length - 4}`;
}

const dateOnly = (s?: string | null) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);

interface Pick {
  releaseDate: string | null;
  precision: DatePrecision;
  label: string;
}

/**
 * RAWG gives one `released` date plus optional per-platform `released_at`,
 * and a `tba` flag. Count down to the earliest upcoming per-platform date,
 * else the game's `released` date. `tba` means no date is announced.
 */
export function pickRawgRelease(game: RawgGame, todayISO: string): Pick {
  const platforms = game.platforms ?? [];
  const allNames = platforms.map((p) => p.platform.name);

  if (game.tba) {
    return { releaseDate: null, precision: "tba", label: platformLabel(allNames) || "Release date not announced" };
  }

  const perPlatform = platforms
    .map((p) => ({ date: dateOnly(p.released_at), name: p.platform.name }))
    .filter((p): p is { date: string; name: string } => p.date !== null);

  const upcoming = perPlatform
    .filter((p) => p.date > todayISO)
    .sort((a, b) => sortValue({ releaseDate: a.date, precision: "day" }) - sortValue({ releaseDate: b.date, precision: "day" }));

  const releaseDate = upcoming[0]?.date ?? dateOnly(game.released);
  if (!releaseDate) {
    return { releaseDate: null, precision: "tba", label: platformLabel(allNames) || "Release date not announced" };
  }

  const onThatDate = perPlatform.filter((p) => p.date === releaseDate).map((p) => p.name);
  return {
    releaseDate,
    precision: "day",
    label: platformLabel(onThatDate.length ? onThatDate : allNames) || "Release date",
  };
}

function overviewOf(game: RawgGame): string | undefined {
  const text = game.description_raw ?? game.description?.replace(/<[^>]+>/g, " ");
  const clean = text?.replace(/\s+/g, " ").trim();
  return clean || undefined;
}

export function normalizeRawgGame(game: RawgGame, todayISO: string, nowISO: string): ReleaseItem {
  const pick = pickRawgRelease(game, todayISO);
  return {
    key: itemKey("game", "rawg", game.id),
    type: "game",
    source: "rawg",
    sourceId: String(game.id),
    title: game.name,
    posterUrl: rawgPoster(game.background_image),
    releaseDate: pick.releaseDate,
    precision: pick.precision,
    releaseLabel: pick.label,
    status: statusOn(pick.releaseDate, pick.precision, todayISO),
    overview: overviewOf(game),
    // The key art, landscape already. (posterUrl may later be swapped for an IGDB cover.)
    backdropUrl: game.background_image ?? game.background_image_additional ?? null,
    mood: pickMood([...(game.genres ?? []), ...(game.tags ?? [])].map((t) => t.slug)),
    addedAt: nowISO,
    lastCheckedAt: nowISO,
  };
}

export function rawgListResult(game: RawgGame, todayISO: string): SearchResult {
  const pick = pickRawgRelease(game, todayISO);
  const year = pick.releaseDate?.slice(0, 4);
  return {
    key: itemKey("game", "rawg", game.id),
    type: "game",
    source: "rawg",
    sourceId: String(game.id),
    title: game.name,
    posterUrl: rawgPoster(game.background_image),
    releaseDate: pick.releaseDate,
    precision: pick.precision,
    subtitle: year ? `Game, ${year}` : "Game, no date yet",
  };
}
