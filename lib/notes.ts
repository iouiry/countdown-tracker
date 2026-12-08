/**
 * Your own notes and tags on a watchlist item. Pure, so it is unit-tested;
 * the server runs every save through these.
 */

export const MAX_TAGS = 8;
export const MAX_TAG_LENGTH = 24;
export const MAX_NOTE_LENGTH = 1000;

/** Offered in the tag picker before you have made any of your own. */
export const SUGGESTED_TAGS = ["Cinema", "Watch with friends", "Pre-order"] as const;

/**
 * Trim, collapse spaces, drop empties and case-insensitive repeats (the
 * first spelling wins), cap each tag's length and the count.
 */
export function cleanTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of input) {
    if (typeof raw !== "string") continue;
    const tag = raw.replace(/\s+/g, " ").trim().slice(0, MAX_TAG_LENGTH).trim();
    const id = tag.toLowerCase();
    if (!tag || seen.has(id)) continue;
    seen.add(id);
    out.push(tag);
    if (out.length === MAX_TAGS) break;
  }
  return out;
}

/** Trimmed and capped; an empty note is no note (undefined). */
export function cleanNote(input: unknown): string | undefined {
  if (typeof input !== "string") return undefined;
  const note = input.replace(/\r\n/g, "\n").trim().slice(0, MAX_NOTE_LENGTH).trim();
  return note || undefined;
}

/** Every tag in use, most used first, then A–Z; for the filter row and the picker. */
export function tagsInUse(items: readonly { tags?: string[] }[]): string[] {
  const counts = new Map<string, { tag: string; n: number }>();
  for (const item of items) {
    for (const tag of item.tags ?? []) {
      const id = tag.toLowerCase();
      const c = counts.get(id);
      if (c) c.n++;
      else counts.set(id, { tag, n: 1 });
    }
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag)).map((c) => c.tag);
}

export const hasTag = (item: { tags?: string[] }, tag: string) =>
  (item.tags ?? []).some((t) => t.toLowerCase() === tag.toLowerCase());
