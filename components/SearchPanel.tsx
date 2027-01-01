"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import type { MediaType, ReleaseItem, SearchResult, SourceError } from "@/lib/types";
import { AddButton } from "./AddButton";
import { Poster, TypeIcon } from "./bits";
import { SearchDetails } from "./SearchDetails";
import { SlideHighlight } from "./SlideHighlight";

type SearchType = "all" | MediaType;
const SEARCH_TYPES: { value: SearchType; label: string }[] = [
  { value: "all", label: "Everything" },
  { value: "movie", label: "Movies" },
  { value: "tv", label: "TV shows" },
  { value: "game", label: "Games" },
];

export function SearchPanel({
  items,
}: {
  /** The watchlist: marks results you already have, and gives their saved date and tags. */
  items: ReleaseItem[];
}) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<SearchType>("all");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [errors, setErrors] = useState<SourceError[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  /** The result whose details are open in place of the list. */
  const [selected, setSelected] = useState<SearchResult | null>(null);
  /** "Search" was pressed with nothing (or one letter) typed. */
  const [hint, setHint] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  /** Where you were in the results, to go back to. */
  const cameFrom = useRef<{ scrollY: number; button: HTMLElement } | null>(null);
  const watched = useMemo(() => new Map(items.map((i) => [i.key, i])), [items]);

  const query = q.trim();

  useEffect(() => {
    if (query.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await api.search(query, type, controller.signal);
        setResults(data.results);
        setErrors(data.errors);
        setFailure(null);
      } catch (e) {
        if (!controller.signal.aborted) setFailure(errorMessage(e));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, type]);

  function show(result: SearchResult, button: HTMLElement) {
    cameFrom.current = { scrollY: window.scrollY, button };
    setSelected(result);
  }

  // Details start at the top; going back returns to the result you clicked.
  useEffect(() => {
    const from = cameFrom.current;
    if (!from) return;
    if (selected) {
      const section = sectionRef.current;
      if (section && section.getBoundingClientRect().top < 0) section.scrollIntoView();
    } else {
      cameFrom.current = null;
      if (!from.button.isConnected) return;
      from.button.focus({ preventScroll: true });
      window.scrollTo({ top: from.scrollY });
    }
  }, [selected]);

  /** Close the details without returning to the clicked result (a new search). */
  function drop() {
    cameFrom.current = null;
    setSelected(null);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "Escape") return;
    if (selected) {
      // Esc in the tag field first closes its suggestions.
      if (e.target instanceof HTMLInputElement && e.target.list) return;
      e.preventDefault(); // a search field also empties itself on Esc
      setSelected(null);
    } else if (e.target instanceof HTMLInputElement) {
      clear();
    }
  }

  function clear() {
    drop();
    setQ("");
    setResults([]);
    setErrors([]);
    setFailure(null);
  }

  /** Results appear while you type; the button is there for everyone who expects one. */
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (query.length < 2) {
      setHint(true);
      inputRef.current?.focus();
    } else {
      inputRef.current?.blur(); // puts the phone's keyboard away, so the results show
    }
  }

  const open = query.length >= 2;

  return (
    <section ref={sectionRef} aria-label="Search" onKeyDown={onKeyDown} className="relative flex flex-col gap-3 scroll-mt-4">
      <form role="search" onSubmit={submit} className="flex flex-col gap-2">
        <label htmlFor="search" className="text-lg font-bold">
          Search for a movie, TV show or game
        </label>
        <div className="flex flex-wrap items-center gap-1 rounded-md border-2 border-faint bg-raise p-1 ring-ink transition-shadow focus-within:border-ink focus-within:ring-1">
          <div className="relative flex flex-1 basis-44 items-center">
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 size-6 text-ink" aria-hidden>
            <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" fill="none" />
            <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            id="search"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            aria-describedby={hint ? "search-hint" : undefined}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setHint(false);
              drop();
              if (e.target.value.trim().length < 2) {
                setResults([]);
                setErrors([]);
              }
            }}
            placeholder="Type a name"
            className="min-h-12 w-full min-w-0 flex-1 bg-transparent pl-12 pr-2 text-lg font-medium placeholder:text-faint focus:outline-none focus-visible:outline-none caret-accent"
          />
          </div>
          <button type="submit" className="btn btn-solid min-h-12 flex-none px-5 max-[22rem]:flex-1">
            Search
          </button>
        </div>
        {hint && (
          <p id="search-hint" role="alert" className="font-bold">
            Type a name first, for example “Spider-Man”.
          </p>
        )}
      </form>

      {open && selected && (
        <SearchDetails
          key={selected.key}
          result={selected}
          item={watched.get(selected.key)}
          items={items}
          onBack={() => setSelected(null)}
        />
      )}

      {open && (
        <div
          hidden={selected !== null}
          className="rounded-md bg-raise p-2"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
            <SlideHighlight
              activeIndex={SEARCH_TYPES.findIndex((t) => t.value === type)}
              className="flex max-sm:w-full"
              role="group"
              aria-label="Show"
              render={(highlighted, styled) =>
                SEARCH_TYPES.map((t, i) => (
                  <button
                    key={t.value}
                    type="button"
                    aria-pressed={highlighted ? undefined : type === t.value}
                    tabIndex={highlighted ? -1 : undefined}
                    onClick={() => setType(t.value)}
                    className={`btn max-sm:flex-auto max-sm:px-2 ${highlighted || i === styled ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
                  >
                    {t.label}
                  </button>
                ))
              }
            />
            <button type="button" onClick={clear} className="btn btn-line max-sm:w-full">
              Close search
            </button>
          </div>
          {errors.map((e) => (
            <p key={e.source} className="px-2 py-1.5 font-semibold text-accent">
              {e.message}
            </p>
          ))}
          {failure && <p className="px-2 py-1.5 font-semibold text-accent">Search failed: {failure}</p>}
          {loading && results.length === 0 && <p className="px-2 py-3 text-faint">Searching…</p>}
          {!loading && !failure && results.length === 0 && errors.length === 0 && (
            <p className="px-2 py-3 text-muted">Nothing found for “{query}”. Check the spelling, or type only part of the name.</p>
          )}
          <ul className="grid sm:grid-cols-2 gap-1">
            {results.map((r) => (
              <li key={r.key} className="flex items-center gap-3 rounded-md pr-2 transition-colors hover:bg-raise">
                <button
                  type="button"
                  onClick={(e) => show(r, e.currentTarget)}
                  className="group flex min-w-0 flex-1 items-center gap-3 p-2 text-left cursor-pointer"
                >
                  <Poster src={r.posterUrl} title={r.title} className="w-12 h-18 rounded-sm shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-semibold leading-snug line-clamp-2 group-hover:text-accent">
                      {r.title}
                    </span>
                    <span className="text-muted flex items-center gap-1.5">
                      <TypeIcon type={r.type} className="size-3.5 text-accent shrink-0" />
                      {r.subtitle}
                    </span>
                  </span>
                  <span className="sr-only">Show details</span>
                </button>
                <AddButton result={r} onList={watched.has(r.key)} short />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
