import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { ReleaseItem } from "../types";

/**
 * Watchlist persistence. Everything else goes through these functions so the
 * JSON file can later be swapped for SQLite.
 */

const DIR = path.join(process.cwd(), "data");
const FILE = path.join(DIR, "watchlist.json");

export async function readWatchlist(): Promise<ReleaseItem[]> {
  let raw: string;
  try {
    raw = await fs.readFile(FILE, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  // Never silently replace a file we can't parse: that would wipe the watchlist.
  const parsed = JSON.parse(raw) as { items?: ReleaseItem[] };
  return Array.isArray(parsed.items) ? parsed.items : [];
}

async function writeWatchlist(items: ReleaseItem[]): Promise<void> {
  await fs.mkdir(DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ version: 1, items }, null, 2), "utf8");
  await fs.rename(tmp, FILE);
}

const g = globalThis as typeof globalThis & { __watchlistQueue?: Promise<unknown> };

/** Serialized read-modify-write so concurrent requests don't clobber each other. */
export function updateWatchlist(
  fn: (items: ReleaseItem[]) => ReleaseItem[] | Promise<ReleaseItem[]>,
): Promise<ReleaseItem[]> {
  const run = (g.__watchlistQueue ?? Promise.resolve()).then(async () => {
    const next = await fn(await readWatchlist());
    await writeWatchlist(next);
    return next;
  });
  g.__watchlistQueue = run.catch(() => undefined);
  return run;
}
