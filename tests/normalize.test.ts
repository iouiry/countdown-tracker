import { describe, expect, it } from "vitest";
import { normalizeRawgGame, rawgListResult, rawgPoster, type RawgGame } from "@/lib/rawg-normalize";
import { mergeRefreshed, needsRegion } from "@/lib/server/items";
import {
  normalizeMovie,
  normalizeTv,
  tmdbListResult,
  withPickedRelease,
  type TmdbMovie,
  type TmdbTv,
} from "@/lib/tmdb-normalize";

const TODAY = "2026-11-28";
const NOW = "2026-11-28T15:00:00.000Z";

function movie(overrides: Partial<TmdbMovie> = {}): TmdbMovie {
  return {
    id: 101,
    title: "Test Movie",
    poster_path: "/p.jpg",
    release_date: "2027-05-01",
    release_dates: {
      results: [
        {
          iso_3166_1: "US",
          release_dates: [
            { release_date: "2027-04-20T00:00:00.000Z", type: 1 },
            { release_date: "2027-05-07T00:00:00.000Z", type: 3 },
            { release_date: "2027-06-20T00:00:00.000Z", type: 4 },
          ],
        },
        { iso_3166_1: "FR", release_dates: [{ release_date: "2027-05-12T00:00:00.000Z", type: 3 }] },
      ],
    },
    ...overrides,
  };
}

describe("normalizeMovie", () => {
  it("uses the wide theatrical date for the region", () => {
    const item = normalizeMovie(movie(), "US", TODAY, NOW);
    expect(item).toMatchObject({
      key: "movie:tmdb:101",
      releaseDate: "2027-05-07",
      precision: "day",
      releaseLabel: "In theaters (US)",
      status: "upcoming",
      posterUrl: "https://image.tmdb.org/t/p/w342/p.jpg",
    });
  });

  it("respects the region setting and records it", () => {
    expect(normalizeMovie(movie(), "FR", TODAY, NOW)).toMatchObject({
      releaseDate: "2027-05-12",
      releaseLabel: "In theaters (FR)",
      region: "FR",
    });
  });

  it("switches to the digital date once the theatrical run has started", () => {
    const item = normalizeMovie(movie(), "US", "2027-05-10", NOW);
    expect(item).toMatchObject({ releaseDate: "2027-06-20", releaseLabel: "Digital release (US)", status: "upcoming" });
  });

  it("uses the US date as a labelled stand-in when the region has none", () => {
    expect(normalizeMovie(movie(), "MA", TODAY, NOW)).toMatchObject({
      releaseDate: "2027-05-07",
      releaseLabel: "In theaters (US) · no MA date yet",
      region: "MA",
    });
  });

  it("ignores a festival premiere: only theatrical or digital dates count as local", () => {
    const m = movie();
    m.release_dates!.results.push({
      iso_3166_1: "MA",
      release_dates: [{ release_date: "2026-11-26T00:00:00.000Z", type: 1 }],
    });
    expect(normalizeMovie(m, "MA", TODAY, NOW).releaseLabel).toBe("In theaters (US) · no MA date yet");
  });

  it("falls back to the primary release date when neither the region nor the US has one", () => {
    const onlyFrance = movie({
      release_dates: {
        results: [{ iso_3166_1: "FR", release_dates: [{ release_date: "2027-05-12T00:00:00.000Z", type: 3 }] }],
      },
    });
    expect(normalizeMovie(onlyFrance, "MA", TODAY, NOW)).toMatchObject({
      releaseDate: "2027-05-01",
      releaseLabel: "Release date · no MA date yet",
    });
    expect(normalizeMovie(onlyFrance, "US", TODAY, NOW).releaseLabel).toBe("Release date · no US date yet");
  });

  it("is TBA when TMDB has no date at all", () => {
    const item = normalizeMovie(movie({ release_date: "", release_dates: { results: [] } }), "US", TODAY, NOW);
    expect(item).toMatchObject({ releaseDate: null, precision: "tba", status: "tba" });
  });
});

function tv(overrides: Partial<TmdbTv> = {}): TmdbTv {
  return {
    id: 202,
    name: "Test Show",
    poster_path: null,
    first_air_date: "2019-01-01",
    last_air_date: "2025-06-01",
    status: "Returning Series",
    next_episode_to_air: null,
    ...overrides,
  };
}

describe("normalizeTv", () => {
  it("counts down to a season premiere", () => {
    const item = normalizeTv(
      tv({ next_episode_to_air: { air_date: "2027-01-15", season_number: 3, episode_number: 1 } }),
      TODAY,
      NOW,
    );
    expect(item).toMatchObject({
      key: "tv:tmdb:202",
      releaseDate: "2027-01-15",
      releaseLabel: "Season 3 premiere",
      status: "upcoming",
      posterUrl: null,
    });
  });

  it("labels a regular next episode", () => {
    const item = normalizeTv(
      tv({ next_episode_to_air: { air_date: "2026-12-02", season_number: 2, episode_number: 5 } }),
      TODAY,
      NOW,
    );
    expect(item.releaseLabel).toBe("Next episode S02E05");
  });

  it("counts down to a new series premiere", () => {
    const item = normalizeTv(tv({ first_air_date: "2027-02-01", status: "Planned" }), TODAY, NOW);
    expect(item).toMatchObject({ releaseDate: "2027-02-01", releaseLabel: "Series premiere" });
  });

  it("marks a returning show without a date as TBA", () => {
    expect(normalizeTv(tv(), TODAY, NOW)).toMatchObject({
      releaseDate: null,
      precision: "tba",
      status: "tba",
      releaseLabel: "Next season not dated yet",
    });
  });

  it("marks ended shows as released", () => {
    expect(normalizeTv(tv({ status: "Ended" }), TODAY, NOW)).toMatchObject({
      status: "released",
      releaseLabel: "Series ended",
      releaseDate: "2025-06-01",
    });
  });
});

describe("tmdbListResult", () => {
  it("builds readable subtitles", () => {
    expect(tmdbListResult({ id: 1, title: "M", release_date: "2027-05-01" }, "movie", TODAY).subtitle).toBe(
      "Movie, 2027",
    );
    expect(tmdbListResult({ id: 2, name: "S", first_air_date: "2019-01-01" }, "tv", TODAY).subtitle).toBe(
      "TV series since 2019",
    );
    expect(tmdbListResult({ id: 3, name: "S", first_air_date: "2027-01-01" }, "tv", TODAY).subtitle).toBe(
      "TV series, premieres 2027",
    );
  });
});

const IMG = "https://media.rawg.io/media/games/abc/cover.jpg";

function game(overrides: Partial<RawgGame> = {}): RawgGame {
  return {
    id: 303,
    name: "Test Game",
    released: "2027-03-05",
    tba: false,
    background_image: IMG,
    platforms: [
      { platform: { id: 187, name: "PlayStation 5" }, released_at: "2027-03-05" },
      { platform: { id: 4, name: "PC" }, released_at: "2027-03-05" },
      { platform: { id: 7, name: "Nintendo Switch" }, released_at: "2027-09-30" },
    ],
    ...overrides,
  };
}

describe("rawgPoster", () => {
  it("requests a server-side crop of RAWG art", () => {
    expect(rawgPoster(IMG)).toBe("https://media.rawg.io/media/crop/600/400/games/abc/cover.jpg");
    expect(rawgPoster(null)).toBeNull();
  });
});

describe("normalizeRawgGame", () => {
  it("counts down to the earliest upcoming platform date and lists those platforms", () => {
    expect(normalizeRawgGame(game(), TODAY, NOW)).toMatchObject({
      key: "game:rawg:303",
      source: "rawg",
      releaseDate: "2027-03-05",
      precision: "day",
      releaseLabel: "PS5, PC",
      status: "upcoming",
    });
  });

  it("moves on to a later platform once the first has launched", () => {
    expect(normalizeRawgGame(game(), "2027-04-01", NOW)).toMatchObject({
      releaseDate: "2027-09-30",
      releaseLabel: "Switch",
      status: "upcoming",
    });
  });

  it("falls back to the game's released date when platforms have none", () => {
    const g = game({ platforms: [{ platform: { id: 4, name: "PC" }, released_at: null }] });
    expect(normalizeRawgGame(g, TODAY, NOW)).toMatchObject({ releaseDate: "2027-03-05", releaseLabel: "PC" });
  });

  it("treats tba as no date, even if a placeholder date is present", () => {
    expect(normalizeRawgGame(game({ tba: true }), TODAY, NOW)).toMatchObject({
      releaseDate: null,
      precision: "tba",
      status: "tba",
      releaseLabel: "PS5, PC, Switch",
    });
  });

  it("is released once every date has passed", () => {
    const g = game({ released: "2024-02-01", platforms: [{ platform: { id: 4, name: "PC" }, released_at: "2024-02-01" }] });
    expect(normalizeRawgGame(g, TODAY, NOW)).toMatchObject({ releaseDate: "2024-02-01", status: "released" });
  });

  it("strips HTML from the description when description_raw is missing", () => {
    expect(normalizeRawgGame(game({ description: "<p>Hello <b>world</b></p>" }), TODAY, NOW).overview).toBe("Hello world");
  });

  it("builds list results", () => {
    expect(rawgListResult(game(), TODAY)).toMatchObject({ subtitle: "Game, 2027", releaseDate: "2027-03-05" });
    expect(rawgListResult(game({ tba: true, released: null }), TODAY).subtitle).toBe("Game, date TBA");
  });
});

describe("mergeRefreshed", () => {
  const base = normalizeMovie(movie(), "US", TODAY, "2026-11-01T00:00:00.000Z");
  const nowMs = Date.parse(NOW);

  it("records a moved date and keeps addedAt", () => {
    const fresh = { ...base, releaseDate: "2027-06-01", addedAt: NOW, lastCheckedAt: NOW };
    const merged = mergeRefreshed(base, fresh, nowMs);
    expect(merged).toMatchObject({
      releaseDate: "2027-06-01",
      previousReleaseDate: "2027-05-07",
      previousPrecision: "day",
      dateChangedAt: NOW,
      addedAt: "2026-11-01T00:00:00.000Z",
    });
  });

  it("keeps a recent change highlight, and drops it after 14 days", () => {
    const old = { ...base, previousReleaseDate: "2027-04-01", previousPrecision: "day" as const, dateChangedAt: "2026-11-20T00:00:00.000Z" };
    expect(mergeRefreshed(old, base, nowMs).previousReleaseDate).toBe("2027-04-01");
    const stale = { ...old, dateChangedAt: "2026-10-01T00:00:00.000Z" };
    expect(mergeRefreshed(stale, base, nowMs).dateChangedAt).toBeUndefined();
  });

  it("doesn't call a switch to another country a moved date", () => {
    const old = { ...base, previousReleaseDate: "2027-04-01", previousPrecision: "day" as const, dateChangedAt: "2026-11-20T00:00:00.000Z" };
    const inFrance = normalizeMovie(movie(), "FR", TODAY, NOW);
    const merged = mergeRefreshed(old, inFrance, nowMs);
    expect(merged).toMatchObject({ releaseDate: "2027-05-12", region: "FR", addedAt: base.addedAt });
    expect(merged.dateChangedAt).toBeUndefined();
    expect(merged.previousReleaseDate).toBeUndefined();
  });
});

describe("needsRegion", () => {
  const us = normalizeMovie(movie(), "US", TODAY, NOW);
  it("flags movies picked for another country, or saved before regions were recorded", () => {
    expect(needsRegion(us, "US")).toBe(false);
    expect(needsRegion(us, "MA")).toBe(true);
    expect(needsRegion({ ...us, region: undefined }, "US")).toBe(true);
  });
  it("never flags TV or games", () => {
    expect(needsRegion(normalizeTv(tv(), TODAY, NOW), "MA")).toBe(false);
  });
});

describe("withPickedRelease", () => {
  it("gives a Discover entry the same date the watchlist picks, not the primary date", () => {
    const m = movie(); // primary 2027-05-01, US theatrical 2027-05-07, no MA dates
    const listed = tmdbListResult({ id: m.id, title: m.title, release_date: m.release_date }, "movie", TODAY);
    expect(listed.releaseDate).toBe("2027-05-01");
    const item = normalizeMovie(m, "MA", TODAY, NOW);
    const picked = withPickedRelease(listed, item);
    expect(picked.releaseDate).toBe(item.releaseDate);
    expect(picked.releaseDate).toBe("2027-05-07");
    expect(picked.precision).toBe("day");
    expect(picked.title).toBe(listed.title);
  });

  it("uses the country's own date when it has one", () => {
    const m = movie();
    const listed = tmdbListResult({ id: m.id, title: m.title, release_date: m.release_date }, "movie", TODAY);
    expect(withPickedRelease(listed, normalizeMovie(m, "FR", TODAY, NOW)).releaseDate).toBe("2027-05-12");
  });
});
