/**
 * The hero's background effect, picked from a title's genres (TMDB) or
 * genres + tags (RAWG). Pure, so it is unit-tested.
 *
 *   embers  fire, sparks and ash   dark fantasy, horror, souls-likes, war, action RPGs
 *   snow    falling snow           winter, snow, Christmas
 *   rain    slanted rain           crime, thriller, mystery, noir
 *   stars   a slow star warp       science fiction, space, cyberpunk
 *   magic   rising glowing motes   fantasy, animation, family
 *   dust    drifting light dust    everything else
 */
export type Mood = "embers" | "snow" | "rain" | "stars" | "magic" | "dust";

export const MOODS: readonly Mood[] = ["embers", "snow", "rain", "stars", "magic", "dust"];

/** Checked in order; the first rule with a matching keyword wins. */
const RULES: readonly (readonly [Mood, readonly string[]])[] = [
  ["snow", ["snow", "winter", "christmas", "arctic"]],
  ["embers", ["horror", "dark-fantasy", "dark", "souls-like", "demons", "hell", "gore", "war", "post-apocalyptic", "survival-horror", "zombies"]],
  ["stars", ["science-fiction", "sci-fi", "space", "cyberpunk", "aliens", "futuristic"]],
  ["rain", ["crime", "thriller", "mystery", "noir", "detective"]],
  ["magic", ["fantasy", "animation", "family", "magic", "fairy-tale"]],
  ["embers", ["action", "role-playing-games-rpg", "hack-and-slash", "action-rpg", "fighting", "western"]],
];

/** "Sci-Fi & Fantasy" -> ["sci-fi", "fantasy"]; "Science Fiction" -> ["science-fiction"]. */
export function moodKeywords(names: readonly string[]): string[] {
  return names.flatMap((n) =>
    n
      .toLowerCase()
      .split(/\s*&\s*/)
      .map((part) => part.trim().replace(/\s+/g, "-"))
      .filter(Boolean),
  );
}

/**
 * TMDB's TV genre "Sci-Fi & Fantasy" lumps both together; when that is the
 * only hint, fantasy (magic) suits more of those shows than a star warp.
 */
export function pickMood(names: readonly string[]): Mood {
  const words = new Set(moodKeywords(names));
  if (names.some((n) => /sci-fi\s*&\s*fantasy/i.test(n)) && !words.has("science-fiction") && !words.has("space")) {
    words.delete("sci-fi");
  }
  for (const [mood, keys] of RULES) {
    if (keys.some((k) => words.has(k))) return mood;
  }
  return "dust";
}

export const isMood = (m: unknown): m is Mood => typeof m === "string" && (MOODS as readonly string[]).includes(m);
