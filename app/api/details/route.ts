import { connection, type NextRequest } from "next/server";
import { errorResponse } from "@/lib/server/errors";
import { rawgDetails } from "@/lib/server/rawg";
import { currentRegion } from "@/lib/server/region";
import { tmdbDetails } from "@/lib/server/tmdb";

/**
 * Details panel data for any title, on the watchlist or not:
 * GET ?key=movie:tmdb:123 (also tv:tmdb:…, game:rawg:…).
 */
export async function GET(req: NextRequest) {
  await connection();
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const m = /^(movie|tv):tmdb:(\d+)$|^game:rawg:(\d+)$/.exec(key);
  if (!m) {
    return Response.json({ error: { message: "Send ?key= like movie:tmdb:123, tv:tmdb:123 or game:rawg:123" } }, { status: 400 });
  }
  const [, tmdbType, tmdbId, rawgId] = m;
  try {
    const details = rawgId
      ? await rawgDetails(rawgId)
      : await tmdbDetails(tmdbType as "movie" | "tv", tmdbId, await currentRegion());
    return Response.json({ details });
  } catch (e) {
    return errorResponse(rawgId ? "rawg" : "tmdb", e);
  }
}
