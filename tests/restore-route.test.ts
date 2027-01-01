import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReleaseItem } from "@/lib/types";

let items: ReleaseItem[] = [];
let pin: string | null = null;
vi.mock("@/lib/server/storage", () => ({
  readWatchlist: async () => items,
  updateWatchlist: async (fn: (list: ReleaseItem[]) => ReleaseItem[]) => (items = await fn(items)),
}));
vi.mock("@/lib/server/pin", () => ({ currentPin: async () => pin, savePin: async (key: string | null) => void (pin = key) }));
vi.mock("@/lib/server/items", () => ({ fetchItem: vi.fn() }));
vi.mock("@/lib/server/region", () => ({ currentRegion: async () => "US" }));

import { NextRequest } from "next/server";
import { DELETE, PUT } from "@/app/api/watchlist/route";

const URL_ = "http://localhost/api/watchlist";
const title = (key: string) => ({ key, title: key, addedAt: "2026-12-01T00:00:00Z", tags: ["Cinema"] }) as ReleaseItem;
const remove = (key: string) => DELETE(new NextRequest(`${URL_}?key=${key}`, { method: "DELETE" }));
const restore = (key: string) => PUT(new NextRequest(URL_, { method: "PUT", body: JSON.stringify({ key }) }));

describe("undoing a removal", () => {
  beforeEach(() => {
    items = [title("movie:tmdb:1"), title("movie:tmdb:2")];
    pin = null;
  });

  it("brings the title back exactly as it was, tags and date added included", async () => {
    const before = items[0];
    await remove(before.key);
    expect(items.map((i) => i.key)).toEqual(["movie:tmdb:2"]);
    expect((await restore(before.key)).status).toBe(200);
    expect(items).toContainEqual(before);
  });

  it("puts it back at the top if it was there", async () => {
    pin = "movie:tmdb:1";
    await remove("movie:tmdb:1");
    expect(pin).toBeNull();
    expect(await (await restore("movie:tmdb:1")).json()).toMatchObject({ pinnedKey: "movie:tmdb:1" });
  });

  it("leaves a title you put at the top since then", async () => {
    pin = "movie:tmdb:1";
    await remove("movie:tmdb:1");
    pin = "movie:tmdb:2";
    await restore("movie:tmdb:1");
    expect(pin).toBe("movie:tmdb:2");
  });

  it("works once, and never adds a title twice", async () => {
    await remove("movie:tmdb:1");
    await restore("movie:tmdb:1");
    expect((await restore("movie:tmdb:1")).status).toBe(404);
    expect(items).toHaveLength(2);
  });
});
