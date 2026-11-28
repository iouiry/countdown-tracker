import type { NextRequest } from "next/server";
import { toSourceError } from "@/lib/server/errors";
import { searchRawg } from "@/lib/server/rawg";
import { searchTmdb } from "@/lib/server/tmdb";
import type { SearchResult, SourceError } from "@/lib/types";

const TYPES = ["all", "movie", "tv", "game"] as const;
type SearchType = (typeof TYPES)[number];

/** Unified search. Returns partial results if one source fails. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  const typeParam = req.nextUrl.searchParams.get("type") ?? "all";
  const type: SearchType = (TYPES as readonly string[]).includes(typeParam)
    ? (typeParam as SearchType)
    : "all";

  if (q.length < 2) return Response.json({ results: [], errors: [] });

  const lists: SearchResult[][] = [];
  const errors: SourceError[] = [];

  const [tmdb, rawg] = await Promise.allSettled([
    type === "game" ? Promise.resolve([]) : searchTmdb(q, type === "all" ? "all" : type),
    type === "all" || type === "game" ? searchRawg(q) : Promise.resolve([]),
  ]);
  if (tmdb.status === "fulfilled") lists.push(tmdb.value);
  else errors.push(toSourceError("tmdb", tmdb.reason));
  if (rawg.status === "fulfilled") lists.push(rawg.value);
  else errors.push(toSourceError("rawg", rawg.reason));

  // Interleave sources so games don't all land at the bottom.
  const results: SearchResult[] = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) if (list[i]) results.push(list[i]);
  }

  return Response.json({ results, errors });
}
