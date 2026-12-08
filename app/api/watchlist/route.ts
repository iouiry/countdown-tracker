import { connection, type NextRequest } from "next/server";
import { errorResponse } from "@/lib/server/errors";
import { fetchItem } from "@/lib/server/items";
import { currentPin, savePin } from "@/lib/server/pin";
import { currentRegion } from "@/lib/server/region";
import { readWatchlist, updateWatchlist } from "@/lib/server/storage";
import { cleanNote, cleanTags } from "@/lib/notes";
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

/** Remove a title: ?key=movie:tmdb:123 */
export async function DELETE(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key");
  if (!key) return Response.json({ error: { message: "Missing ?key=" } }, { status: 400 });
  const items = await updateWatchlist((list) => list.filter((i) => i.key !== key));
  if ((await currentPin()) === key) await savePin(null);
  return Response.json({ items });
}

/**
 * Your notes and tags on an item: body { key, note?, tags? }. Fields left
 * out stay as they are; an empty note or tag list clears it.
 */
export async function PATCH(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { key?: unknown; note?: unknown; tags?: unknown } | null;
  if (typeof body?.key !== "string") {
    return Response.json({ error: { message: "Send { key, note?, tags? }" } }, { status: 400 });
  }
  const key = body.key;
  let updated: ReleaseItem | undefined;
  const items = await updateWatchlist((list) =>
    list.map((item) => {
      if (item.key !== key) return item;
      const next = { ...item };
      if ("note" in body) next.note = cleanNote(body.note);
      if ("tags" in body) {
        const tags = cleanTags(body.tags);
        next.tags = tags.length ? tags : undefined;
      }
      updated = next;
      return next;
    }),
  );
  if (!updated) return Response.json({ error: { message: "That title isn't on your watchlist" } }, { status: 404 });
  return Response.json({ item: updated, items });
}
