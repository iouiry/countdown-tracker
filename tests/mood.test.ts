import { describe, expect, it } from "vitest";
import { isMood, moodKeywords, pickMood } from "@/lib/mood";
import { normalizeRawgGame } from "@/lib/rawg-normalize";
import { needsScene } from "@/lib/server/items";
import { normalizeMovie, normalizeTv } from "@/lib/tmdb-normalize";

const TODAY = "2026-12-08";
const NOW = "2026-12-08T12:00:00.000Z";

describe("moodKeywords", () => {
  it("splits TMDB's combined genres and slugs names", () => {
    expect(moodKeywords(["Sci-Fi & Fantasy", "Science Fiction", "action-rpg"])).toEqual([
      "sci-fi",
      "fantasy",
      "science-fiction",
      "action-rpg",
    ]);
  });
});

describe("pickMood", () => {
  it("dark fantasy games get embers (Path of Exile 2's real genres + tags)", () => {
    expect(pickMood(["action", "adventure", "role-playing-games-rpg", "horror", "dark-fantasy", "souls-like"])).toBe("embers");
  });

  it("a plain action RPG with no tags still gets embers", () => {
    expect(pickMood(["action", "role-playing-games-rpg"])).toBe("embers");
  });

  it("science fiction beats action (Avengers)", () => {
    expect(pickMood(["Science Fiction", "Action", "Adventure"])).toBe("stars");
  });

  it("crime beats action (a Batman film)", () => {
    expect(pickMood(["Crime", "Mystery", "Action"])).toBe("rain");
  });

  it("TMDB TV's 'Sci-Fi & Fantasy' alone reads as fantasy", () => {
    expect(pickMood(["Sci-Fi & Fantasy", "Action & Adventure"])).toBe("magic");
  });

  it("snow wins over everything", () => {
    expect(pickMood(["horror", "snow"])).toBe("snow");
  });

  it("falls back to dust", () => {
    expect(pickMood([])).toBe("dust");
    expect(pickMood(["Drama", "Romance"])).toBe("dust");
  });
});

describe("normalizers set backdrop + mood", () => {
  it("movie", () => {
    const item = normalizeMovie(
      { id: 1, title: "M", backdrop_path: "/b.jpg", genres: [{ id: 27, name: "Horror" }] },
      "US",
      TODAY,
      NOW,
    );
    expect(item).toMatchObject({ backdropUrl: "https://image.tmdb.org/t/p/w1280/b.jpg", mood: "embers" });
  });

  it("tv without backdrop or genres", () => {
    expect(normalizeTv({ id: 2, name: "T" }, TODAY, NOW)).toMatchObject({ backdropUrl: null, mood: "dust" });
  });

  it("game uses the key art and genre + tag slugs", () => {
    const item = normalizeRawgGame(
      {
        id: 3,
        name: "G",
        background_image: "https://media.rawg.io/media/games/a.jpg",
        background_image_additional: "https://media.rawg.io/media/screenshots/b.jpg",
        genres: [{ slug: "action" }],
        tags: [{ slug: "space" }],
      },
      TODAY,
      NOW,
    );
    expect(item).toMatchObject({ backdropUrl: "https://media.rawg.io/media/games/a.jpg", mood: "stars" });
  });
});

describe("needsScene / isMood", () => {
  it("items saved before the scene existed get re-normalized once", () => {
    const item = normalizeTv({ id: 2, name: "T" }, TODAY, NOW);
    expect(needsScene(item)).toBe(false);
    expect(needsScene({ ...item, mood: undefined })).toBe(true);
  });

  it("validates mood names", () => {
    expect(isMood("embers")).toBe(true);
    expect(isMood("lava")).toBe(false);
  });
});
