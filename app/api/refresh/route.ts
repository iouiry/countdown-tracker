import type { NextRequest } from "next/server";
import { refreshWatchlist } from "@/lib/server/items";

/** Re-check release dates. Body { force?: boolean }; without force only items older than 12h. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { force?: boolean } | null;
  return Response.json(await refreshWatchlist(body?.force === true));
}
