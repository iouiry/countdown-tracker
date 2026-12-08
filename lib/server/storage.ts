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
const SETTINGS_FILE = path.join(DIR, "settings.json");

export interface Settings {
  /** Country for movie release dates (ISO 3166-1). Unset = RELEASE_REGION. */
  region?: string;
  /** Watchlist key shown in the Next Up block instead of the soonest release. */
  pinnedKey?: string;
}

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

async function writeJson(file: string, data: unknown): Promise<void> {
  await fs.mkdir(DIR, { recursive: true });
  const tmp = `${file}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, file);
}

const writeWatchlist = (items: ReleaseItem[]) => writeJson(FILE, { version: 1, items });

export async function readSettings(): Promise<Settings> {
  let raw: string;
  try {
    raw = await fs.readFile(SETTINGS_FILE, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw e;
  }
  const parsed = JSON.parse(raw) as Settings | null;
  return parsed && typeof parsed === "object" ? parsed : {};
}

export async function writeSettings(settings: Settings): Promise<void> {
  await writeJson(SETTINGS_FILE, settings);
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
