import { describe, expect, it } from "vitest";
import {
  normalizeRawgDetails,
  normalizeTmdbDetails,
  pickTmdbTrailer,
  watchOptions,
  type TmdbVideo,
} from "@/lib/details-normalize";

const v = (over: Partial<TmdbVideo>): TmdbVideo => ({ site: "YouTube", type: "Trailer", key: "k", name: "n", ...over });

describe("pickTmdbTrailer", () => {
  it("prefers trailers over teasers, official first, newest first", () => {
    const videos = [
      v({ type: "Featurette", key: "feat", published_at: "2026-12-08" }),
      v({ type: "Teaser", key: "teaser", official: true, published_at: "2026-12-07" }),
      v({ type: "Trailer", key: "fan", official: false, published_at: "2026-12-06" }),
      v({ type: "Trailer", key: "old", official: true, published_at: "2026-05-01" }),
      v({ type: "Trailer", key: "new", official: true, published_at: "2026-11-01" }),
    ];
    expect(pickTmdbTrailer(videos)).toEqual({ kind: "youtube", youtubeKey: "new", name: "n" });
  });

  it("falls back to a teaser (Avengers only had a teaser among the newest)", () => {
    expect(pickTmdbTrailer([v({ type: "Featurette" }), v({ type: "Teaser", key: "t" })])?.kind).toBe("youtube");
  });

  it("skips non-YouTube videos and featurettes", () => {
    expect(pickTmdbTrailer([v({ site: "Vimeo" }), v({ type: "Featurette" }), v({ type: "Behind the Scenes" })])).toBeNull();
  });
});

describe("watchOptions", () => {
  const results = {
    US: {
      link: "https://www.themoviedb.org/movie/550/watch?locale=US",
      flatrate: [
        { provider_name: "Netflix", logo_path: "/n.png", display_priority: 2 },
        { provider_name: "Hulu", logo_path: null, display_priority: 1 },
      ],
      ads: [{ provider_name: "Tubi", logo_path: "/t.png" }],
      buy: [{ provider_name: "Apple TV Store", logo_path: "/a.png" }],
    },
    MA: {},
  };

  it("groups providers by how you watch, in TMDB's display order", () => {
    expect(watchOptions(results, "US")).toEqual({
      region: "US",
      link: "https://www.themoviedb.org/movie/550/watch?locale=US",
      stream: [
        { name: "Hulu", logoUrl: null },
        { name: "Netflix", logoUrl: "https://image.tmdb.org/t/p/w92/n.png" },
      ],
      free: [{ name: "Tubi", logoUrl: "https://image.tmdb.org/t/p/w92/t.png" }],
      rent: [],
      buy: [{ name: "Apple TV Store", logoUrl: "https://image.tmdb.org/t/p/w92/a.png" }],
    });
  });

  it("is null for a country with nothing listed", () => {
    expect(watchOptions(results, "MA")).toBeNull();
    expect(watchOptions(results, "FR")).toBeNull();
    expect(watchOptions(undefined, "US")).toBeNull();
  });
});

describe("normalizeTmdbDetails", () => {
  it("movie: directors, cast in billing order, runtime, links", () => {
    const d = normalizeTmdbDetails(
      {
        id: 1003596,
        title: "Avengers: Doomsday",
        tagline: "Meet your doom.",
        runtime: 152,
        genres: [{ name: "Science Fiction" }],
        credits: {
          cast: [
            { name: "Chris Evans", character: "Steve Rogers", profile_path: "/c.jpg", order: 1 },
            { name: "Robert Downey Jr.", character: "Victor von Doom", profile_path: null, order: 0 },
          ],
          crew: [
            { name: "Joe Russo", job: "Director" },
            { name: "Someone", job: "Editor" },
          ],
        },
        videos: { results: [v({ type: "Teaser", key: "iUmHyeNfcXo", name: "In Theaters December 18" })] },
      },
      "movie",
      "MA",
    );
    expect(d).toMatchObject({
      key: "movie:tmdb:1003596",
      tagline: "Meet your doom.",
      runtimeMinutes: 152,
      credits: [{ label: "Directed by", names: ["Joe Russo"] }],
      trailer: { kind: "youtube", youtubeKey: "iUmHyeNfcXo" },
      watch: null,
      sourceUrl: "https://www.themoviedb.org/movie/1003596",
    });
    expect(d.cast.map((c) => c.name)).toEqual(["Robert Downey Jr.", "Chris Evans"]);
    expect(d.cast[1].photoUrl).toBe("https://image.tmdb.org/t/p/w185/c.jpg");
    expect(d.trailerSearchUrl).toContain("Avengers%3A%20Doomsday%20trailer");
  });

  it("tv: creators, networks, characters from aggregate credits, episode length", () => {
    const d = normalizeTmdbDetails(
      {
        id: 224377,
        name: "Harry Potter",
        created_by: [{ name: "Francesca Gardiner" }],
        networks: [{ name: "HBO" }],
        episode_run_time: [],
        aggregate_credits: { cast: [{ name: "Dominic McLaughlin", roles: [{ character: "Harry Potter" }] }] },
      },
      "tv",
      "US",
    );
    expect(d).toMatchObject({
      credits: [{ label: "Created by", names: ["Francesca Gardiner"] }],
      networks: ["HBO"],
      runtimeMinutes: null,
      cast: [{ name: "Dominic McLaughlin", character: "Harry Potter", photoUrl: null }],
      trailer: null,
    });
  });
});

describe("normalizeRawgDetails", () => {
  const game = {
    id: 391403,
    slug: "path-of-exile-2",
    name: "Path of Exile 2",
    developers: [{ name: "Grinding Gear Games" }],
    publishers: [{ name: "Grinding Gear Games" }],
    stores: [
      { store: { id: 1, name: "Steam", domain: "store.steampowered.com" } },
      { store: { id: 3, name: "PlayStation Store", domain: "store.playstation.com" } },
    ],
  };

  it("store links from /stores, falling back to the store's site; publisher shown only if different", () => {
    const d = normalizeRawgDetails(game, [], [{ store_id: 1, url: "https://store.steampowered.com/app/2694490/" }]);
    expect(d).toMatchObject({
      key: "game:rawg:391403",
      credits: [{ label: "Developer", names: ["Grinding Gear Games"] }],
      stores: [
        { name: "Steam", url: "https://store.steampowered.com/app/2694490/" },
        { name: "PlayStation Store", url: "https://store.playstation.com" },
      ],
      trailer: null,
      sourceUrl: "https://rawg.io/games/path-of-exile-2",
    });
    expect(d.trailerSearchUrl).toContain("Path%20of%20Exile%202%20game%20trailer");
  });

  it("plays RAWG's clip when it has one", () => {
    const d = normalizeRawgDetails(game, [{ name: "Launch Trailer", preview: "p.jpg", data: { "480": "a480.mp4", max: "amax.mp4" } }], []);
    expect(d.trailer).toEqual({ kind: "file", url: "amax.mp4", posterUrl: "p.jpg", name: "Launch Trailer" });
  });
});
