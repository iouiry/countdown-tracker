/**
 * IGDB is used only for game box art: RAWG stays the source of game dates,
 * but has nothing but landscape screenshots. Pure helpers, no fetch.
 * API docs: https://api-docs.igdb.com/
 */

/** Minimal shape of an IGDB `games` row with `cover.image_id` expanded. */
export interface IgdbGame {
  id: number;
  name: string;
  slug?: string;
  cover?: { id: number; image_id?: string } | null;
  first_release_date?: number; // Unix seconds
}

/** What we know about the RAWG game we want a cover for. */
export interface CoverQuery {
  slug: string;
  name: string;
  year: number | null;
}

/** `t_cover_big_2x` is 528×748: sharp in the 2:3 poster frames on HiDPI screens. */
export function igdbCoverUrl(imageId: string): string {
  return `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${imageId}.jpg`;
}

/** A double-quoted Apicalypse string literal. */
export function apicalypseString(s: string): string {
  return `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/** Lower-case, drop ™/®, apostrophes and punctuation, collapse spaces. */
export function normalizeTitle(s: string): string {
  return s
    .replace(/[™®©]/g, "") // before NFKD, which would turn ™ into "TM"
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’‘`]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const yearOf = (g: IgdbGame) =>
  g.first_release_date ? new Date(g.first_release_date * 1000).getUTCFullYear() : null;

/**
 * The IGDB game that is the same title as the RAWG one, or null.
 * Exact slug first, then same normalized name whose release year is within
 * a year (or unknown on either side). Never guesses beyond that, so an
 * unmatched game keeps its RAWG art.
 */
export function pickIgdbMatch(candidates: IgdbGame[], q: CoverQuery): IgdbGame | null {
  const withCover = candidates.filter((g) => g.cover?.image_id);
  const bySlug = withCover.find((g) => g.slug === q.slug);
  if (bySlug) return bySlug;

  const name = normalizeTitle(q.name);
  const sameName = withCover.filter((g) => normalizeTitle(g.name) === name);
  if (q.year === null) return sameName[0] ?? null;

  let best: IgdbGame | null = null;
  let bestGap = Infinity;
  for (const g of sameName) {
    const y = yearOf(g);
    const gap = y === null ? 0.5 : Math.abs(y - q.year);
    if (gap <= 1 && gap < bestGap) {
      best = g;
      bestGap = gap;
    }
  }
  return best;
}
