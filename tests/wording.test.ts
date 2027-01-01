import { describe, expect, it } from "vitest";
import { plainLabel } from "@/lib/wording";

describe("plainLabel", () => {
  it.each([
    ["Next episode S01E03", "Season 1, episode 3"],
    ["Next episode S12E10", "Season 12, episode 10"],
    ["Series premiere", "First episode"],
    ["Season 3 premiere", "Season 3 starts"],
    ["Digital release (US)", "To rent or buy at home (United States)"],
    ["In theaters (US) · no MA date yet", "In theaters (United States), no date for Morocco yet"],
    ["Release date · no US date yet", "Date from another country, no date for United States yet"],
    ["Xbox Series X|S, PS5, PC", "Xbox Series X|S, PS5, PC"],
    ["Canceled", "Canceled"],
  ])("%s reads as %s", (label, plain) => expect(plainLabel(label)).toBe(plain));

  it("leaves out your own country, and names any other", () => {
    expect(plainLabel("In theaters (US)", "US")).toBe("In theaters");
    expect(plainLabel("In theaters (US) · no MA date yet", "MA")).toBe("In theaters (United States), no date for Morocco yet");
  });
});
