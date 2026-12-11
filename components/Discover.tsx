"use client";

import { openDetails } from "./DetailsPanel";
import { useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { formatRelease } from "@/lib/dates";
import { DISCOVER_SORTS, SORT_POOL, isDiscoverSort, sortDiscover, type DiscoverSort } from "@/lib/discover-sort";
import type { MediaType, ReleaseItem, SearchResult } from "@/lib/types";
import { AddButton } from "./AddButton";
import { Poster, TypeIcon } from "./bits";
import { SlideHighlight } from "./SlideHighlight";
import { Tilt } from "./Tilt";
import { RelativeDate } from "./Countdown";
import { REGION_EVENT, type RegionChange } from "./RegionPicker";

const TABS: { value: MediaType; label: string; noun: string; blurb: string }[] = [
  { value: "movie", label: "Movies", noun: "movies", blurb: "Popular movies opening in theaters soon." },
  { value: "tv", label: "TV", noun: "TV shows", blurb: "New series premiering soon." },
  { value: "game", label: "Games", noun: "games", blurb: "The most anticipated games of the next 12 months." },
];

type TabState =
  | {
      results: SearchResult[];
      worldwide?: boolean;
      /** Last page loaded (1-based). */
      page: number;
      hasMore: boolean;
      loadingMore?: boolean;
      moreError?: string;
    }
  | { error: string };

/** Popularity order can shift between page requests: keep the first copy of each title. */
function appendUnique(list: SearchResult[], more: SearchResult[]): SearchResult[] {
  const seen = new Set(list.map((r) => r.key));
  return [...list, ...more.filter((r) => !seen.has(r.key) && seen.add(r.key))];
}

export function Discover() {
  const [tab, setTab] = useState<MediaType>("movie");
  const [data, setData] = useState<Partial<Record<MediaType, TabState>>>({});
  const [items, setItems] = useState<ReleaseItem[]>([]);
  const [sort, setSort] = useState<DiscoverSort>("popular");

  useEffect(() => {
    api.watchlist().then(setItems, () => undefined);
    // New country: movie dates differ, so drop loaded lists and refetch.
    const onRegion = (e: Event) => {
      setItems((e as CustomEvent<RegionChange>).detail.items);
      setData({});
    };
    window.addEventListener(REGION_EVENT, onRegion);
    return () => window.removeEventListener(REGION_EVENT, onRegion);
  }, []);

  useEffect(() => {
    if (data[tab]) return;
    let cancelled = false;
    const t = tab;
    api.discover(t).then(
      (r) => {
        if (cancelled) return;
        const first = { results: r.results, worldwide: r.worldwide, page: 1, hasMore: r.hasMore };
        setData((d) => ({ ...d, [t]: first }));
        if (sort !== "popular") fillPool(t, first);
      },
      (e) => !cancelled && setData((d) => ({ ...d, [t]: { error: errorMessage(e) } })),
    );
    return () => {
      cancelled = true;
    };
    // fillPool only reads its arguments and setData; sort is read when page 1 arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, data]);

  /**
   * A sort other than popularity needs a bigger pool to mean much: load more
   * popular pages until SORT_POOL titles are in (or the list ends).
   */
  /** Writes a tab's list unless it was dropped meanwhile (a new country clears all lists). */
  const keep = (d: Partial<Record<MediaType, TabState>>, t: MediaType, next: TabState) =>
    d[t] && !("error" in d[t]) ? { ...d, [t]: next } : d;

  async function fillPool(t: MediaType, start: Extract<TabState, { page: number }>) {
    if (start.results.length >= SORT_POOL || !start.hasMore || start.loadingMore) return;
    setData((d) => keep(d, t, { ...start, loadingMore: true, moreError: undefined }));
    let cur = start;
    try {
      while (cur.results.length < SORT_POOL && cur.hasMore) {
        const r = await api.discover(t, cur.page + 1, cur.worldwide);
        cur = { ...cur, results: appendUnique(cur.results, r.results), page: cur.page + 1, hasMore: r.hasMore };
        const next = cur;
        setData((d) => keep(d, t, { ...next, loadingMore: true }));
      }
      setData((d) => keep(d, t, { ...cur, loadingMore: false }));
    } catch (e) {
      setData((d) => keep(d, t, { ...cur, loadingMore: false, moreError: errorMessage(e) }));
    }
  }

  function changeSort(next: DiscoverSort) {
    setSort(next);
    const state = data[tab];
    if (next !== "popular" && state && !("error" in state)) fillPool(tab, state);
  }

  async function loadMore() {
    const t = tab;
    const state = data[t];
    if (!state || "error" in state || state.loadingMore) return;
    const patch = (p: Partial<Extract<TabState, { page: number }>>) =>
      setData((d) => {
        const cur = d[t];
        return cur && !("error" in cur) ? { ...d, [t]: { ...cur, ...p } } : d;
      });
    patch({ loadingMore: true, moreError: undefined });
    try {
      const r = await api.discover(t, state.page + 1, state.worldwide);
      setData((d) => {
        const cur = d[t];
        if (!cur || "error" in cur) return d;
        return {
          ...d,
          [t]: { ...cur, results: appendUnique(cur.results, r.results), page: cur.page + 1, hasMore: r.hasMore, loadingMore: false },
        };
      });
    } catch (e) {
      patch({ loadingMore: false, moreError: errorMessage(e) });
    }
  }

  const watchKeys = useMemo(() => new Set(items.map((i) => i.key)), [items]);
  const current = data[tab];
  const shown = useMemo(
    () => (current && "results" in current ? sortDiscover(current.results, sort) : []),
    [current, sort],
  );
  const filling = sort !== "popular" && !!current && "results" in current && !!current.loadingMore && current.results.length < SORT_POOL;
  const active = TABS.find((t) => t.value === tab)!;

  return (
    <div className="flex flex-col gap-8 pt-8 sm:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="kicker text-ink mb-4">
            <span aria-hidden className="flex gap-1">
              <span className="size-3 bg-accent" />
              <span className="size-3 bg-ink" />
            </span>
            Discover
          </p>
          <h1 className="headline text-6xl sm:text-8xl">
            Coming up next<span className="text-accent">.</span>
          </h1>
          <p className="text-muted mt-3 text-lg">
            {current && "worldwide" in current && current.worldwide
              ? "TMDB lists no upcoming theatrical dates for your country yet, so these are popular upcoming movies worldwide."
              : active.blurb}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <SlideHighlight
          activeIndex={TABS.findIndex((t) => t.value === tab)}
          className="flex gap-1 bg-ink p-1"
          role="tablist"
          aria-label="Category"
          render={(highlighted, styled) =>
            TABS.map((t, i) => (
              <button
                key={t.value}
                type="button"
                role={highlighted ? undefined : "tab"}
                aria-selected={highlighted ? undefined : tab === t.value}
                tabIndex={highlighted ? -1 : undefined}
                onClick={() => setTab(t.value)}
                className={`px-4 py-1.5 inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider transition-colors ${
                  highlighted || i === styled ? "bg-accent text-paper" : "text-paper-muted hover:text-paper"
                }`}
              >
                <TypeIcon type={t.value} className="size-4" />
                {t.label}
              </button>
            ))
          }
        />
        <SortPicker value={sort} onChange={changeSort} />
        </div>
      </div>

      <div className="border-t-2 border-ink" />
      {sort !== "popular" && current && "results" in current && current.results.length > 0 && (
        <p className="-mt-4 text-sm text-muted" aria-live="polite">
          {filling
            ? `Loading more ${active.noun} to sort…`
            : `The ${current.results.length} most popular upcoming ${active.noun}, ${SORT_PHRASE[sort]}.`}
        </p>
      )}

      {!current && <p className="text-faint">Loading upcoming {active.noun}…</p>}
      {current && "error" in current && (
        <p className="border-2 border-accent p-4 font-bold text-accent">{current.error}</p>
      )}
      {current && "results" in current && current.results.length === 0 && (
        <p className="text-muted">Nothing upcoming found right now.</p>
      )}
      {current && "results" in current && (
        <ul key={`${tab}-${sort}`} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-5 gap-y-10">
          {shown.map((r, i) => (
            // --i restarts for each loaded page, so new tiles rise in right away.
            <li key={r.key} className="rise group flex flex-col gap-3" style={{ "--i": Math.min(i % 20, 15) } as React.CSSProperties}>
              <Tilt>
                <button type="button" onClick={() => openDetails(r)} className="block w-full cursor-pointer" aria-label={`${r.title}: details and trailer`}>
                  <Poster
                    src={r.posterUrl}
                    title={r.title}
                    className="w-full aspect-[2/3] rounded-sm"
                  />
                </button>
                {/* Red date sticker with a gold offset shadow, slapped over the poster's bottom edge. */}
                <span className="sticker absolute -bottom-3 left-2 -rotate-2 bg-accent px-2.5 py-1 text-paper numerals text-xl leading-none shadow-[3px_3px_0_var(--ink)]">
                  <RelativeDate date={r.releaseDate} precision={r.precision} />
                </span>
              </Tilt>
              <div className="min-w-0 mt-2">
                <p className="font-bold leading-snug line-clamp-2 text-ink" title={r.title}>
                  <button type="button" onClick={() => openDetails(r)} className="text-left hover:text-accent">
                    {r.title}
                  </button>
                </p>
                <p className="text-sm text-faint mt-0.5">{formatRelease(r.releaseDate, r.precision)}</p>
              </div>
              <AddButton
                result={r}
                onList={watchKeys.has(r.key)}
                onAdded={(item) => setItems((prev) => [...prev, item])}
              />
            </li>
          ))}
        </ul>
      )}
      {current && "results" in current && current.results.length > 0 && (
        <div className="flex flex-col items-center gap-3 pt-4">
          {current.hasMore ? (
            <button
              type="button"
              onClick={loadMore}
              disabled={current.loadingMore}
              aria-busy={current.loadingMore}
              className="inline-flex items-center gap-2 border-2 border-ink px-6 py-3 font-extrabold uppercase tracking-wider hover:bg-ink hover:text-paper disabled:cursor-wait disabled:opacity-70"
            >
              {current.loadingMore ? "Loading…" : `Load more ${active.noun}`}
            </button>
          ) : (
            <p className="text-sm text-faint">
              That&apos;s all {current.results.length} upcoming {active.noun} listed{tab === "game" ? " with a release date in the next 12 months" : ""}.
            </p>
          )}
          {current.moreError && (
            <p role="alert" className="text-sm font-bold text-accent">
              Couldn&apos;t load more: {current.moreError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const SORT_PHRASE: Record<DiscoverSort, string> = {
  popular: "most popular first",
  soonest: "soonest first",
  latest: "furthest away first",
  title: "from A to Z",
};

/** "Sort [Most popular v]", in the style of the "Dates for" picker. */
function SortPicker({ value, onChange }: { value: DiscoverSort; onChange: (s: DiscoverSort) => void }) {
  return (
    <label className="flex items-center gap-2 bg-ink p-1 pl-3">
      <span className="text-xs font-extrabold uppercase tracking-widest text-paper-muted">Sort</span>
      <span className="relative">
        <select
          value={value}
          onChange={(e) => isDiscoverSort(e.target.value) && onChange(e.target.value)}
          className="field-sizing-content appearance-none bg-accent text-paper pl-2.5 pr-7 py-1.5 text-sm font-extrabold uppercase tracking-wider cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&>option]:bg-paper [&>option]:text-ink [&>option]:normal-case"
        >
          {DISCOVER_SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <svg viewBox="0 0 10 6" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-2.5 text-paper" aria-hidden>
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </span>
    </label>
  );
}
