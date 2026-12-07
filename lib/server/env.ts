import "server-only";
import type { KeyStatus } from "../types";
import { MissingKeysError } from "./errors";

const val = (name: string) => process.env[name]?.trim() || "";

/** RELEASE_REGION from .env.local: the region until one is picked in the app. */
export function defaultRegion(): string {
  return (val("RELEASE_REGION") || "US").toUpperCase();
}

export function tmdbToken(): string {
  const token = val("TMDB_TOKEN");
  if (!token) throw new MissingKeysError("tmdb", ["TMDB_TOKEN"]);
  return token;
}

export function rawgKey(): string {
  const key = val("RAWG_API_KEY");
  if (!key) throw new MissingKeysError("rawg", ["RAWG_API_KEY"]);
  return key;
}

/** Optional: Twitch app credentials for IGDB box art. null when not set. */
export function igdbCreds(): { clientId: string; secret: string } | null {
  const clientId = val("IGDB_CLIENT_ID");
  const secret = val("IGDB_CLIENT_SECRET");
  return clientId && secret ? { clientId, secret } : null;
}

export function keyStatus(region: string): KeyStatus {
  return {
    tmdb: !!val("TMDB_TOKEN"),
    rawg: !!val("RAWG_API_KEY"),
    region,
  };
}
