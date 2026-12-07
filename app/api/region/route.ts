import type { NextRequest } from "next/server";
import { isRegion } from "@/lib/regions";
import { refreshWatchlist } from "@/lib/server/items";
import { saveRegion } from "@/lib/server/region";

/**
 * Pick the country for movie release dates: body { region: "MA" }. Saved
 * movies are re-picked for it right away (mostly from cache).
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { region?: unknown } | null;
  const region = typeof body?.region === "string" ? body.region.toUpperCase() : null;
  if (!isRegion(region)) {
    return Response.json({ error: { message: "Send { region: a country code like US or MA }" } }, { status: 400 });
  }
  await saveRegion(region);
  return Response.json({ region, ...(await refreshWatchlist(false)) });
}
