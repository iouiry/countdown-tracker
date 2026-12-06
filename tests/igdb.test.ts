import { describe, expect, it } from "vitest";
import {
  apicalypseString,
  igdbCoverUrl,
  pickIgdbMatch,
  type IgdbGame,
} from "@/lib/igdb-normalize";

// 2027-03-05 and 2026-12-11 as IGDB Unix timestamps (seconds).
const T2027 = Date.UTC(2027, 2, 5) / 1000;
const T2026 = Date.UTC(2026, 11, 11) / 1000;

const game = (over: Partial<IgdbGame>): IgdbGame => ({
  id: 1,
  name: "Test Game",
  slug: "test-game",
  cover: { id: 9, image_id: "co1abc" },
  first_release_date: T2027,
  ...over,
});

describe("igdbCoverUrl", () => {
  it("builds a 2x cover URL from an image id", () => {
    expect(igdbCoverUrl("co1wyy")).toBe("https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co1wyy.jpg");
  });
});

describe("apicalypseString", () => {
  it("quotes and escapes for an Apicalypse query", () => {
    expect(apicalypseString('Say "Hi" \\ now')).toBe('"Say \\"Hi\\" \\\\ now"');
  });
});

describe("pickIgdbMatch", () => {
  it("prefers an exact slug match", () => {
    const a = game({ id: 1, slug: "other", name: "Test Game" });
    const b = game({ id: 2, slug: "test-game", name: "Test Game (Deluxe)" });
    expect(pickIgdbMatch([a, b], { slug: "test-game", name: "Test Game", year: 2027 })?.id).toBe(2);
  });

  it("matches on name ignoring case, punctuation and trademarks", () => {
    const c = game({ id: 3, slug: "x-1", name: "Marvel’s Wolverine™" });
    expect(pickIgdbMatch([c], { slug: "wolverine", name: "Marvel's Wolverine", year: 2027 })?.id).toBe(3);
  });

  it("uses the release year to choose between same-name games", () => {
    const old = game({ id: 4, slug: "a", name: "Fable", first_release_date: Date.UTC(2004, 8, 14) / 1000 });
    const neu = game({ id: 5, slug: "b", name: "Fable", first_release_date: T2026 });
    expect(pickIgdbMatch([old, neu], { slug: "fable-2", name: "Fable", year: 2026 })?.id).toBe(5);
  });

  it("rejects a name match whose year is far off", () => {
    const old = game({ id: 4, slug: "a", name: "Fable", first_release_date: Date.UTC(2004, 8, 14) / 1000 });
    expect(pickIgdbMatch([old], { slug: "fable-2", name: "Fable", year: 2026 })).toBeNull();
  });

  it("ignores candidates without a cover and returns null when nothing fits", () => {
    const noCover = game({ id: 6, cover: undefined });
    const other = game({ id: 7, slug: "another", name: "Another Game" });
    expect(pickIgdbMatch([noCover, other], { slug: "test-game", name: "Test Game", year: 2027 })).toBeNull();
  });

  it("accepts a name match when either year is unknown", () => {
    const tba = game({ id: 8, slug: "z", first_release_date: undefined });
    expect(pickIgdbMatch([tba], { slug: "nope", name: "Test Game", year: null })?.id).toBe(8);
  });
});
