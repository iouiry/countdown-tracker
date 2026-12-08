import type { NextRequest } from "next/server";
import { savePin } from "@/lib/server/pin";
import { readWatchlist } from "@/lib/server/storage";

/**
 * Pin a watchlist item to the Next Up block: body { key: "movie:tmdb:123" },
 * or { key: null } to go back to showing the soonest release.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { key?: unknown } | null;
  const key = body?.key;
  if (key !== null && typeof key !== "string") {
    return Response.json({ error: { message: "Send { key: a watchlist key, or null to unpin }" } }, { status: 400 });
  }
  if (key !== null && !(await readWatchlist()).some((i) => i.key === key)) {
    return Response.json({ error: { message: "That title isn't on your watchlist" } }, { status: 404 });
  }
  await savePin(key);
  return Response.json({ pinnedKey: key });
}
