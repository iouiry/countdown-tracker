import type { NextRequest } from "next/server";
import { errorResponse } from "@/lib/server/errors";
import { discoverGames } from "@/lib/server/rawg";
import { currentRegion } from "@/lib/server/region";
import { discoverMovies, discoverTv } from "@/lib/server/tmdb";

/** Upcoming titles for the Discover tab: ?type=movie|tv|game */
export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type") ?? "movie";
  try {
    switch (type) {
      case "movie":
        return Response.json(await discoverMovies(await currentRegion()));
      case "tv":
        return Response.json({ results: await discoverTv() });
      case "game":
        return Response.json({ results: await discoverGames() });
      default:
        return Response.json({ error: { message: `Unknown type "${type}"` } }, { status: 400 });
    }
  } catch (e) {
    return errorResponse(type === "game" ? "rawg" : "tmdb", e);
  }
}
