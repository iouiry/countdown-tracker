import { connection, type NextRequest } from "next/server";
import { errorResponse } from "@/lib/server/errors";
import { fetchItem } from "@/lib/server/items";
import { currentPin, savePin } from "@/lib/server/pin";
import { currentRegion } from "@/lib/server/region";
import { readWatchlist, updateWatchlist } from "@/lib/server/storage";
import { cleanTags } from "@/lib/tags";
import { itemKey, sourceFor, type MediaType, type ReleaseItem } from "@/lib/types";

const MEDIA_TYPES: MediaType[] = ["movie", "tv", "game"];

export async function GET() {
  await connection();
  return Response.json({ items: await readWatchlist() });
}

/** Add a title: body { type, sourceId }. Details are fetched server-side. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { type?: string; sourceId?: string } | null;
  const type = body?.type as MediaType | undefined;
  const sourceId = String(body?.sourceId ?? "");
  if (!type || !MEDIA_TYPES.includes(type) || !/^\d+$/.test(sourceId)) {
    return Response.json(
      { error: { message: "Send { type: movie|tv|game, sourceId: numeric id }" } },
      { status: 400 },
    );
  }

  const key = itemKey(type, sourceFor(type), sourceId);
  const existing = (await readWatchlist()).find((i) => i.key === key);
  if (existing) return Response.json({ item: existing });

  try {
    const item = await fetchItem(type, sourceId, await currentRegion(), true);
    await updateWatchlist((items) =>
      items.some((i) => i.key === key) ? items : [...items, item],
    );
    return Response.json({ item }, { status: 201 });
  } catch (e) {
    return errorResponse(sourceFor(type), e);
  }
}

/** Titles removed since the server started, so a removal can be undone exactly (newest last). */
const removed = new Map<string, { item: ReleaseItem; pinned: boolean }>();
const MAX_REMOVED = 50;

/** Remove a title: ?key=movie:tmdb:123 */
export async function DELETE(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key");
  if (!key) return Response.json({ error: { message: "Missing ?key=" } }, { status: 400 });
  let gone: ReleaseItem | undefined;
  const items = await updateWatchlist((list) => {
    gone = list.find((i) => i.key === key);
    return list.filter((i) => i.key !== key);
  });
  const pinned = (await currentPin()) === key;
  if (pinned) await savePin(null);
  if (gone) {
    removed.delete(key);
    removed.set(key, { item: gone, pinned });
    if (removed.size > MAX_REMOVED) removed.delete(removed.keys().next().value!);
  }
  return Response.json({ items });
}

/** Undo a removal: body { key }. */
export async function PUT(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { key?: unknown } | null;
  const entry = typeof body?.key === "string" ? removed.get(body.key) : undefined;
  if (!entry) {
    return Response.json(
      { error: { message: "It couldn't be brought back. Search for its name to add it again." } },
      { status: 404 },
    );
  }
  const { item, pinned } = entry;
  const items = await updateWatchlist((list) => (list.some((i) => i.key === item.key) ? list : [...list, item]));
  if (pinned && !(await currentPin())) await savePin(item.key);
  removed.delete(item.key);
  return Response.json({ items, pinnedKey: await currentPin() });
}

/**
 * Your tags on an item: body { key, tags }. An empty list clears them.
 */
export async function PATCH(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { key?: unknown; tags?: unknown } | null;
  if (typeof body?.key !== "string" || !Array.isArray(body.tags)) {
    return Response.json({ error: { message: "Send { key, tags: [...] }" } }, { status: 400 });
  }
  const key = body.key;
  let updated: ReleaseItem | undefined;
  const items = await updateWatchlist((list) =>
    list.map((item) => {
      if (item.key !== key) return item;
      const tags = cleanTags(body.tags);
      const next = { ...item, tags: tags.length ? tags : undefined };
      updated = next;
      return next;
    }),
  );
  if (!updated) return Response.json({ error: { message: "That title isn't on your watchlist" } }, { status: 404 });
  return Response.json({ item: updated, items });
}
