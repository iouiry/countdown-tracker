import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ fetchItem: vi.fn(), tmdbDetails: vi.fn() }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/lib/server/items", () => ({ fetchItem: mocks.fetchItem }));
vi.mock("@/lib/server/tmdb", () => ({ tmdbDetails: mocks.tmdbDetails }));
vi.mock("@/lib/server/rawg", () => ({ rawgDetails: vi.fn() }));
vi.mock("@/lib/server/region", () => ({ currentRegion: async () => "MA" }));

import { GET } from "@/app/api/details/route";

const get = async (query: string) => {
  const req = { nextUrl: new URL(`http://localhost/api/details?${query}`) } as Parameters<typeof GET>[0];
  const res = await GET(req);
  return { status: res.status, body: await res.json() };
};

beforeEach(() => {
  mocks.fetchItem.mockReset().mockResolvedValue({ key: "movie:tmdb:1", releaseDate: "2026-12-18" });
  mocks.tmdbDetails.mockReset().mockResolvedValue({ title: "Avengers" });
});

describe("GET /api/details", () => {
  it("adds the watchlist's own date when asked, for the chosen country", async () => {
    const { body } = await get("key=movie:tmdb:1&release=1");
    expect(mocks.fetchItem).toHaveBeenCalledWith("movie", "1", "MA");
    expect(body.release.releaseDate).toBe("2026-12-18");
  });

  it("doesn't look the date up unless asked", async () => {
    const { body } = await get("key=movie:tmdb:1");
    expect(mocks.fetchItem).not.toHaveBeenCalled();
    expect(body).toEqual({ details: { title: "Avengers" } });
  });

  it("still sends the details when the date can't be checked", async () => {
    mocks.fetchItem.mockRejectedValue(new Error("down"));
    const { status, body } = await get("key=movie:tmdb:1&release=1");
    expect(status).toBe(200);
    expect(body).toEqual({ details: { title: "Avengers" }, release: null });
  });

  it("rejects a malformed key", async () => {
    expect((await get("key=movie:rawg:1&release=1")).status).toBe(400);
  });
});
