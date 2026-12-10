import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/** The user's palette (DESIGN.md › Color). */
const PALETTE = new Set(["#0F1432", "#FFAA00", "#FF001E", "#F4F5FA", "#E0001B"]);

/** The Next Up scene's mood effects (fire, snow, rain…) need their own colors. */
const EXEMPT = new Set(["components/HeroScene.tsx"]);

const ROOT = join(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

describe("palette", () => {
  it("uses only the user's palette colors in components/ and app/", () => {
    const offPalette: string[] = [];
    for (const file of [...sourceFiles(join(ROOT, "components")), ...sourceFiles(join(ROOT, "app"))]) {
      const rel = relative(ROOT, file).replaceAll("\\", "/");
      if (EXEMPT.has(rel)) continue;
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          for (const m of line.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g)) {
            if (!PALETTE.has(m[0].toUpperCase())) offPalette.push(`${rel}:${i + 1} ${m[0]}`);
          }
        });
    }
    expect(offPalette).toEqual([]);
  });
});
