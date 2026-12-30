import { connection, type NextRequest } from "next/server";
import { errorResponse } from "@/lib/server/errors";
import { fetchItem } from "@/lib/server/items";
import { rawgDetails } from "@/lib/server/rawg";
import { currentRegion } from "@/lib/server/region";
import { tmdbDetails } from "@/lib/server/tmdb";
import type { MediaType } from "@/lib/types";

/**
 * Details panel data for any title, on the watchlist or not:
 * GET ?key=movie:tmdb:123 (also tv:tmdb:…, game:rawg:…).
 * &release=1 adds `release`: the item as the watchlist would save it, so its
 * date matches what Add gives (null when it couldn't be checked).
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
    const region = await currentRegion();
    const type = (tmdbType ?? "game") as MediaType;
    const withRelease = req.nextUrl.searchParams.get("release") === "1";
    const [details, release] = await Promise.all([
      type === "game" ? rawgDetails(rawgId) : tmdbDetails(type, tmdbId, region),
      withRelease ? fetchItem(type, tmdbId ?? rawgId, region).catch(() => null) : undefined,
    ]);
    return Response.json({ details, release });
  } catch (e) {
    return errorResponse(rawgId ? "rawg" : "tmdb", e);
  }
}
