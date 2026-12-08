"use client";

import { useEffect, useId, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { cleanTags, hasTag, MAX_NOTE_LENGTH, MAX_TAG_LENGTH, MAX_TAGS, SUGGESTED_TAGS } from "@/lib/notes";
import type { ReleaseItem } from "@/lib/types";

/** Fired on window after a note or tags were saved; detail = the updated item. */
export const ITEM_UPDATED_EVENT = "item-updated";

type Save = { state: "idle" } | { state: "saving" } | { state: "saved" } | { state: "error"; message: string };

/**
 * Your tags and note for a watchlist item, in the details panel. Tags save
 * as soon as they change; the note saves when you leave the box.
 */
export function NotesEditor({
  itemKey,
  initialNote,
  initialTags,
  knownTags,
}: {
  itemKey: string;
  initialNote: string;
  initialTags: string[];
  /** Tags used on other items, offered as suggestions. */
  knownTags: string[];
}) {
  const [tags, setTags] = useState(initialTags);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState(initialNote);
  const [savedNote, setSavedNote] = useState(initialNote);
  const [save, setSave] = useState<Save>({ state: "idle" });
  const listId = useId();

  async function persist(changes: { note?: string; tags?: string[] }) {
    setSave({ state: "saving" });
    try {
      const item = await api.annotate(itemKey, changes);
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
    if (!(await persist({ tags: clean }))) setTags(prev);
  }

  function addDraft() {
    if (draft.trim()) changeTags([...tags, draft]);
    setDraft("");
  }

  async function saveNote() {
    if (note.trim() === savedNote.trim()) return;
    const item = await persist({ note });
    if (item) setSavedNote(item.note ?? "");
  }

  // Save the note a moment after you stop typing, and once more if the panel
  // closes before that (Esc right after typing).
  const pending = useRef<{ note: string; dirty: boolean }>({ note, dirty: false });
  useEffect(() => {
    pending.current = { note, dirty: note.trim() !== savedNote.trim() };
  }, [note, savedNote]);
  useEffect(() => {
    if (note.trim() === savedNote.trim()) return;
    const t = setTimeout(saveNote, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note, savedNote]);
  useEffect(
    () => () => {
      const p = pending.current;
      if (p.dirty) {
        api.annotate(itemKey, { note: p.note }).then(
          (item) => window.dispatchEvent(new CustomEvent<ReleaseItem>(ITEM_UPDATED_EVENT, { detail: item })),
          () => undefined,
        );
      }
    },
    [itemKey],
  );

  const suggestions = [...knownTags, ...SUGGESTED_TAGS].filter(
    (t, i, all) => !hasTag({ tags }, t) && all.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i,
  );
  const full = tags.length >= MAX_TAGS;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="kicker text-accent flex-1">Your notes</h3>
        <span aria-live="polite" className={`text-xs font-semibold ${save.state === "error" ? "text-accent" : "text-faint"}`}>
          {save.state === "saving" && "Saving…"}
          {save.state === "saved" && "Saved"}
          {save.state === "error" && `Couldn't save: ${save.message}`}
        </span>
      </div>

      {tags.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
          {tags.map((t) => (
            <li key={t} className="inline-flex items-center bg-ink text-paper text-sm font-bold">
              <span className="pl-2.5 py-1">{t}</span>
              <button
                type="button"
                onClick={() => changeTags(tags.filter((x) => x !== t))}
                className="px-2 py-1 hover:bg-accent"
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
              placeholder="Add a tag"
              className="min-w-0 flex-1 border-2 border-ink bg-paper px-3 py-1.5 text-sm placeholder:text-faint focus-visible:outline-offset-0"
            />
            <datalist id={listId}>
              {suggestions.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <button type="submit" className="border-2 border-l-0 border-ink bg-ink px-3 text-sm font-extrabold uppercase tracking-wider text-paper hover:bg-accent hover:border-accent">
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
                  className="border-2 border-dashed border-rule px-2 py-0.5 text-xs font-bold text-muted hover:border-ink hover:text-ink"
                >
                  + {t}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <label className="sr-only" htmlFor={`${listId}-note`}>
        Note
      </label>
      <textarea
        id={`${listId}-note`}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={saveNote}
        maxLength={MAX_NOTE_LENGTH}
        rows={3}
        placeholder="A note for yourself, like who to go with or which edition to pre-order"
        className="w-full resize-y border-2 border-ink bg-paper px-3 py-2 text-sm leading-relaxed placeholder:text-faint focus-visible:outline-offset-0"
      />
    </section>
  );
}
