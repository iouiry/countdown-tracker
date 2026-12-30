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
  { value: "all", label: "All" },
  { value: "movie", label: "Movies" },
  { value: "tv", label: "TV" },
  { value: "game", label: "Games" },
];

export function SearchPanel({
  items,
  onAdded,
}: {
  /** The watchlist: marks results you already have, and gives their saved date and tags. */
  items: ReleaseItem[];
  onAdded: (item: ReleaseItem) => void;
}) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<SearchType>("all");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [errors, setErrors] = useState<SourceError[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  /** The result whose details are open in place of the list. */
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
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

  const open = query.length >= 2;

  return (
    <section ref={sectionRef} aria-label="Search" onKeyDown={onKeyDown} className="relative flex flex-col gap-3 scroll-mt-4">
      <div className="flex flex-col md:flex-row gap-2 border-2 border-ink bg-paper p-1.5 transition-colors focus-within:border-accent">
        <label className="relative flex-1 flex items-center">
          <span className="sr-only">Search movies, shows and games</span>
          <svg viewBox="0 0 24 24" className="absolute left-3 size-5 text-ink" aria-hidden>
            <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" fill="none" />
            <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              drop();
              if (e.target.value.trim().length < 2) {
                setResults([]);
                setErrors([]);
              }
            }}
            placeholder="Search a movie, show or game to track"
            className="w-full bg-transparent pl-11 pr-3 py-2.5 text-[17px] placeholder:text-faint focus:outline-none caret-accent"
          />
        </label>
        <SlideHighlight
          activeIndex={SEARCH_TYPES.findIndex((t) => t.value === type)}
          className="flex gap-1"
          role="group"
          aria-label="Search in"
          render={(highlighted, styled) =>
            SEARCH_TYPES.map((t, i) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={highlighted ? undefined : type === t.value}
                tabIndex={highlighted ? -1 : undefined}
                onClick={() => {
                  setType(t.value);
                  drop();
                }}
                className={`flex-1 md:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-extrabold uppercase tracking-wider whitespace-nowrap transition-colors ${
                  highlighted || i === styled ? "bg-ink text-paper" : "text-muted hover:text-ink hover:bg-rule"
                }`}
              >
                {t.value !== "all" && <TypeIcon type={t.value} className="size-4" />}
                {t.label}
              </button>
            ))
          }
        />
      </div>

      {open && selected && (
        <SearchDetails
          key={selected.key}
          result={selected}
          item={watched.get(selected.key)}
          items={items}
          onAdded={onAdded}
          onBack={() => setSelected(null)}
        />
      )}

      {open && (
        <div
          hidden={selected !== null}
          className="border-2 border-ink bg-paper p-2 shadow-[6px_6px_0_var(--accent)]"
          aria-live="polite"
        >
          {errors.map((e) => (
            <p key={e.source} className="px-2 py-1.5 text-sm font-semibold text-accent">
              {e.message}
            </p>
          ))}
          {failure && <p className="px-2 py-1.5 text-sm font-semibold text-accent">Search failed: {failure}</p>}
          {loading && results.length === 0 && <p className="px-2 py-3 text-faint">Searching…</p>}
          {!loading && !failure && results.length === 0 && errors.length === 0 && (
            <p className="px-2 py-3 text-muted">Nothing found for “{query}”. Try the original title.</p>
          )}
          <ul className="grid sm:grid-cols-2 gap-1">
            {results.map((r) => (
              <li key={r.key} className="flex items-center gap-3 pr-2 hover:bg-accent-soft">
                <button
                  type="button"
                  onClick={(e) => show(r, e.currentTarget)}
                  className="group flex min-w-0 flex-1 items-center gap-3 p-2 text-left cursor-pointer"
                >
                  <Poster src={r.posterUrl} title={r.title} className="w-10 h-15 rounded-[2px] shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold truncate group-hover:text-accent" title={r.title}>
                      {r.title}
                    </span>
                    <span className="text-sm text-muted flex items-center gap-1.5">
                      <TypeIcon type={r.type} className="size-3.5 text-accent shrink-0" />
                      {r.subtitle}
                    </span>
                  </span>
                  <span className="sr-only">Show details</span>
                </button>
                <AddButton result={r} onList={watched.has(r.key)} onAdded={onAdded} />
              </li>
            ))}
          </ul>
          <div className="flex justify-end px-2 pt-1">
            <button type="button" onClick={clear} className="text-sm font-semibold text-muted hover:text-accent">
              Close search
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
