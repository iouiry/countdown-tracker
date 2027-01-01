import { api, errorMessage } from "@/lib/api-client";
import type { ReleaseItem } from "@/lib/types";

/**
 * Changes to your list can start anywhere (a poster, the details panel,
 * search, Coming soon). They all go through here: every screen hears about
 * them, and a message at the bottom says what happened and how to undo it.
 */
export const LIST_EVENT = "list-change";
export type ListChange = {
  items?: ReleaseItem[];
  added?: ReleaseItem;
  removedKey?: string;
  pinnedKey?: string | null;
};

export const NOTICE_EVENT = "notice";
export type Notice = {
  text: string;
  error?: boolean;
  /** Brings a removed title back. */
  undo?: () => void;
  /** Offers to go to this title on your list. */
  showKey?: string;
};

/** Asks the list to scroll to a title. */
export const SHOW_TITLE_EVENT = "show-title";
export const titleId = (key: string) => `title-${key.replaceAll(":", "-")}`;

const emit = <T>(name: string, detail: T) => window.dispatchEvent(new CustomEvent<T>(name, { detail }));
export const notify = (notice: Notice) => emit(NOTICE_EVENT, notice);
const listChanged = (change: ListChange) => emit(LIST_EVENT, change);

export function applyListChange(items: ReleaseItem[], change: ListChange): ReleaseItem[] {
  let next = change.items ?? items;
  const { added, removedKey } = change;
  if (added && !next.some((i) => i.key === added.key)) next = [...next, added];
  if (removedKey) next = next.filter((i) => i.key !== removedKey);
  return next;
}

export async function addTitle(result: Pick<ReleaseItem, "type" | "sourceId">) {
  const added = await api.add(result.type, result.sourceId);
  listChanged({ added });
  notify({ text: `${added.title} is on your list.`, showKey: added.key });
}

export async function removeTitle(item: Pick<ReleaseItem, "key" | "title">) {
  listChanged({ removedKey: item.key });
  try {
    listChanged({ items: await api.remove(item.key) });
    notify({ text: `${item.title} was removed.`, undo: () => restoreTitle(item) });
  } catch (e) {
    notify({ text: `Couldn't remove ${item.title}: ${errorMessage(e)}`, error: true });
    await api.watchlist().then((items) => listChanged({ items }), () => undefined);
  }
}

async function restoreTitle(item: Pick<ReleaseItem, "key" | "title">) {
  try {
    listChanged(await api.restore(item.key));
    notify({ text: `${item.title} is back on your list.`, showKey: item.key });
  } catch (e) {
    notify({ text: errorMessage(e), error: true });
  }
}

/** Lead the page with this title; null = back to whatever comes out soonest. */
export async function showFirst(item: Pick<ReleaseItem, "key" | "title"> | null) {
  listChanged({ pinnedKey: item?.key ?? null });
  try {
    await api.setPin(item?.key ?? null);
    notify(item ? { text: `${item.title} is now at the top.`, showKey: item.key } : { text: "The next release is at the top again." });
  } catch (e) {
    notify({ text: `That didn't work: ${errorMessage(e)}`, error: true });
    await api.status().then((s) => listChanged({ pinnedKey: s.pinnedKey ?? null }), () => undefined);
  }
}
