import type { NextRequest } from "next/server";
import { errorResponse } from "@/lib/server/errors";
import { discoverGames } from "@/lib/server/rawg";
import { currentRegion } from "@/lib/server/region";
import { discoverMovies, discoverTv } from "@/lib/server/tmdb";

/**
 * Upcoming titles for the Discover tab: ?type=movie|tv|game&page=1.
 * Movies: pages after the first send back &worldwide=1 if page 1 said so.
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const type = params.get("type") ?? "movie";
  const page = Number(params.get("page") ?? "1");
  if (!Number.isInteger(page) || page < 1 || page > 500) {
    return Response.json({ error: { message: "page must be a whole number from 1 to 500" } }, { status: 400 });
  }
  try {
    switch (type) {
      case "movie":
        return Response.json(await discoverMovies(await currentRegion(), page, params.get("worldwide") === "1"));
      case "tv":
        return Response.json(await discoverTv(page));
      case "game":
        return Response.json(await discoverGames(page));
      default:
        return Response.json({ error: { message: `Unknown type "${type}"` } }, { status: 400 });
    }
  } catch (e) {
    return errorResponse(type === "game" ? "rawg" : "tmdb", e);
  }
}
