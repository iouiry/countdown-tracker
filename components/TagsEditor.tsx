"use client";

import { useEffect, useId, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { cleanTags, hasTag, MAX_TAG_LENGTH, MAX_TAGS, SUGGESTED_TAGS } from "@/lib/tags";
import type { ReleaseItem } from "@/lib/types";

/** Fired on window after tags were saved; detail = the updated item. */
export const ITEM_UPDATED_EVENT = "item-updated";

type Save = { state: "idle" } | { state: "saving" } | { state: "saved" } | { state: "error"; message: string };

/**
 * Your tags for a watchlist item, in the details panel. They save as soon
 * as they change.
 */
export function TagsEditor({
  itemKey,
  initialTags,
  knownTags,
}: {
  itemKey: string;
  initialTags: string[];
  /** Tags used on other items, offered as suggestions. */
  knownTags: string[];
}) {
  const [tags, setTags] = useState(initialTags);
  const [draft, setDraft] = useState("");
  const [save, setSave] = useState<Save>({ state: "idle" });
  const listId = useId();

  // The same title can be open under the search bar and in the panel: keep both in step.
  useEffect(() => {
    const onUpdated = (e: Event) => {
      const item = (e as CustomEvent<ReleaseItem>).detail;
      if (item.key === itemKey) setTags(item.tags ?? []);
    };
    window.addEventListener(ITEM_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(ITEM_UPDATED_EVENT, onUpdated);
  }, [itemKey]);

  async function persist(next: string[]) {
    setSave({ state: "saving" });
    try {
      const item = await api.setTags(itemKey, next);
      window.dispatchEvent(new CustomEvent<ReleaseItem>(ITEM_UPDATED_EVENT, { detail: item }));
      setSave({ state: "saved" });
      return item;
    } catch (e) {
      setSave({ state: "error", message: errorMessage(e) });
      return null;
    }
  }

  async function changeTags(next: string[]) {
    const prev = tags;
    const clean = cleanTags(next);
    setTags(clean);
    if (!(await persist(clean))) setTags(prev);
  }

  function addDraft() {
    if (draft.trim()) changeTags([...tags, draft]);
    setDraft("");
  }

  const suggestions = [...knownTags, ...SUGGESTED_TAGS].filter(
    (t, i, all) => !hasTag({ tags }, t) && all.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i,
  );
  const full = tags.length >= MAX_TAGS;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex-1">
          <h3 className="text-lg font-bold">Your tags</h3>
          <p className="text-muted">Short notes for yourself, to group your titles.</p>
        </div>
        <span aria-live="polite" className={`text-sm font-semibold ${save.state === "error" ? "text-accent" : "text-faint"}`}>
          {save.state === "saving" && "Saving…"}
          {save.state === "saved" && "Saved"}
          {save.state === "error" && `Couldn't save: ${save.message}`}
        </span>
      </div>

      {tags.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
          {tags.map((t) => (
            <li key={t} className="inline-flex items-center overflow-hidden rounded-md bg-ink text-paper font-bold">
              <span className="pl-3 py-2">{t}</span>
              <button
                type="button"
                onClick={() => changeTags(tags.filter((x) => x !== t))}
                className="min-h-11 px-3.5 hover:bg-live hover:text-on-live"
                aria-label={`Remove tag ${t}`}
              >
                <svg viewBox="0 0 16 16" className="size-3" aria-hidden>
                  <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!full && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addDraft();
            }}
            className="flex"
          >
            <label className="sr-only" htmlFor={`${listId}-tag`}>
              Add a tag
            </label>
            <input
              id={`${listId}-tag`}
              list={listId}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={MAX_TAG_LENGTH}
              placeholder="Write your own"
              className="min-w-0 flex-1 rounded-l-md border-[1.5px] border-r-0 border-rule bg-transparent min-h-11 px-3 text-base placeholder:text-faint focus-visible:outline-offset-0"
            />
            <datalist id={listId}>
              {suggestions.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <button type="submit" className="rounded-r-md bg-ink px-5 font-bold text-paper transition-colors hover:bg-live hover:text-on-live">
              Add
            </button>
          </form>
          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {suggestions.slice(0, 5).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => changeTags([...tags, t])}
                  className="min-h-11 rounded-md bg-raise px-3.5 font-bold transition-colors text-muted hover:bg-ink hover:text-paper"
                >
                  + {t}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
