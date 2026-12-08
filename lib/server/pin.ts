import "server-only";
import { readSettings, writeSettings } from "./storage";

/** The watchlist key pinned to the Next Up block, or null for "the soonest". */
export async function currentPin(): Promise<string | null> {
  const { pinnedKey } = await readSettings();
  return typeof pinnedKey === "string" ? pinnedKey : null;
}

export async function savePin(key: string | null): Promise<void> {
  const settings = await readSettings();
  if (key) settings.pinnedKey = key;
  else delete settings.pinnedKey;
  await writeSettings(settings);
}
