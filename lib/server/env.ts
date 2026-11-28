import "server-only";
import type { KeyStatus } from "../types";
import { MissingKeysError } from "./errors";

const val = (name: string) => process.env[name]?.trim() || "";

export function region(): string {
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

export function keyStatus(): KeyStatus {
  return {
    tmdb: !!val("TMDB_TOKEN"),
    rawg: !!val("RAWG_API_KEY"),
    region: region(),
  };
}
