import { describe, expect, it } from "vitest";
import { cleanNote, cleanTags, hasTag, MAX_TAGS, tagsInUse } from "@/lib/notes";
import { mergeRefreshed } from "@/lib/server/items";
import { normalizeTv } from "@/lib/tmdb-normalize";

describe("cleanTags", () => {
  it("trims, collapses spaces and drops empties and case-insensitive repeats", () => {
    expect(cleanTags(["  Watch   with friends ", "", "cinema", "Cinema", 42, "CINEMA "])).toEqual(["Watch with friends", "cinema"]);
  });

  it("caps the length of each tag and the number of tags", () => {
    expect(cleanTags(["x".repeat(40)])).toEqual(["x".repeat(24)]);
    expect(cleanTags(Array.from({ length: 12 }, (_, i) => `t${i}`))).toHaveLength(MAX_TAGS);
  });

  it("ignores anything that isn't a list", () => {
    expect(cleanTags("cinema")).toEqual([]);
    expect(cleanTags(null)).toEqual([]);
  });
});

describe("cleanNote", () => {
  it("trims and turns an empty note into no note", () => {
    expect(cleanNote("  Book IMAX seats \r\n with Sam ")).toBe("Book IMAX seats \n with Sam");
    expect(cleanNote("   ")).toBeUndefined();
    expect(cleanNote(5)).toBeUndefined();
  });

  it("caps the length", () => {
    expect(cleanNote("a".repeat(1500))).toHaveLength(1000);
  });
});

describe("tagsInUse / hasTag", () => {
  const items = [{ tags: ["Cinema", "Pre-order"] }, { tags: ["cinema"] }, {}, { tags: ["Alone"] }];

  it("lists each tag once, most used first, then A–Z", () => {
    expect(tagsInUse(items)).toEqual(["Cinema", "Alone", "Pre-order"]);
  });

  it("matches tags case-insensitively", () => {
    expect(hasTag(items[1], "CINEMA")).toBe(true);
    expect(hasTag(items[2], "Cinema")).toBe(false);
  });
});

describe("refresh keeps your notes and tags", () => {
  it("mergeRefreshed carries note and tags over from the saved item", () => {
    const old = { ...normalizeTv({ id: 1, name: "T" }, "2026-12-08", "2026-12-01T00:00:00.000Z"), note: "Watch weekly", tags: ["Cinema"] };
    const fresh = normalizeTv({ id: 1, name: "T" }, "2026-12-08", "2026-12-08T00:00:00.000Z");
    expect(mergeRefreshed(old, fresh, Date.parse("2026-12-08T00:00:00Z"))).toMatchObject({ note: "Watch weekly", tags: ["Cinema"] });
  });
});
