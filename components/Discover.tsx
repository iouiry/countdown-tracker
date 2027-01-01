"use client";

import { openDetails } from "./DetailsPanel";
import { useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { formatRelease } from "@/lib/dates";
import { DISCOVER_SORTS, SORT_POOL, isDiscoverSort, sortDiscover, type DiscoverSort } from "@/lib/discover-sort";
import type { MediaType, ReleaseItem, SearchResult } from "@/lib/types";
import { AddButton } from "./AddButton";
import { Poster } from "./bits";
import { Tilt } from "./Tilt";
import { RelativeDate } from "./Countdown";
import { applyListChange, LIST_EVENT, type ListChange } from "./list-events";
import { REGION_EVENT, type RegionChange } from "./RegionPicker";
import { SearchPanel } from "./SearchPanel";

const TABS: { value: MediaType; label: string; noun: string; blurb: string }[] = [
  { value: "movie", label: "Movies", noun: "movies", blurb: "Popular movies opening in theaters soon." },
  { value: "tv", label: "TV shows", noun: "TV shows", blurb: "New TV shows starting soon." },
  { value: "game", label: "Games", noun: "games", blurb: "The games people are waiting for most, in the next 12 months." },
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
    const onList = (e: Event) => setItems((prev) => applyListChange(prev, (e as CustomEvent<ListChange>).detail));
    window.addEventListener(REGION_EVENT, onRegion);
    window.addEventListener(LIST_EVENT, onList);
    return () => {
      window.removeEventListener(REGION_EVENT, onRegion);
      window.removeEventListener(LIST_EVENT, onList);
    };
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
    <div className="wrap flex flex-col gap-6">
      <h1 className="sr-only">Coming soon</h1>
      <div className="pb-4 sm:pb-8">
        <SearchPanel items={items} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        {/* The categories are the headline. */}
        <div role="tablist" aria-label="Kind" className="flex flex-wrap gap-x-4 sm:gap-x-10">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
              className={`headline pt-1 pb-2 text-[7.4vw] sm:text-6xl lg:text-7xl cursor-pointer border-b-4 sm:border-b-[6px] transition-colors ${
                tab === t.value ? "text-ink border-accent" : "text-ink/60 border-transparent hover:text-ink hover:border-rule"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <SortPicker value={sort} onChange={changeSort} />
      </div>
      <p className="max-w-2xl text-lg text-muted">
        {current && "worldwide" in current && current.worldwide
          ? "There are no cinema dates for your country yet, so these are popular movies from around the world."
          : active.blurb}
      </p>

      {sort !== "popular" && current && "results" in current && current.results.length > 0 && (
        <p className="-mt-3 text-muted" aria-live="polite">
          {filling
            ? `Loading more ${active.noun} to sort…`
            : `The ${current.results.length} most popular upcoming ${active.noun}, ${SORT_PHRASE[sort]}.`}
        </p>
      )}

      {!current && (
        <div role="status" aria-label={`Loading upcoming ${active.noun}`} className={GRID}>
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="skeleton aspect-[2/3]" />
          ))}
        </div>
      )}
      {current && "error" in current && (
        <p className="rounded-md bg-accent-soft p-4 font-bold text-accent">{current.error}</p>
      )}
      {current && "results" in current && current.results.length === 0 && (
        <p className="text-muted">Nothing upcoming found right now.</p>
      )}
      {current && "results" in current && (
        <ul key={`${tab}-${sort}`} className={GRID}>
          {shown.map((r, i) => (
            // --i restarts for each loaded page, so new tiles rise in right away.
            <li key={r.key} className="rise group flex min-w-0 flex-col" style={{ "--i": Math.min(i % 20, 8) } as React.CSSProperties}>
              <Tilt>
                <button type="button" onClick={() => openDetails(r)} className="block w-full cursor-pointer" aria-label={`${r.title}: details and trailer`}>
                  <Poster src={r.posterUrl} title={r.title} className="w-full aspect-[2/3] rounded-md" />
                </button>
              </Tilt>
              <p className="headline mt-3 text-xl sm:text-2xl">
                <RelativeDate date={r.releaseDate} precision={r.precision} />
              </p>
              <p className="mt-1.5 text-lg font-bold leading-snug line-clamp-3">
                <button type="button" onClick={() => openDetails(r)} className="text-left cursor-pointer hover:text-accent">
                  {r.title}
                </button>
              </p>
              <p className="mt-0.5 mb-3 text-muted">{formatRelease(r.releaseDate, r.precision)}</p>
              {/* mt-auto: the buttons line up across a row whatever the title's length. */}
              <AddButton
                result={r}
                onList={watchKeys.has(r.key)}
                className="mt-auto"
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
              className="btn btn-line min-h-12 px-7"
            >
              {current.loadingMore ? "Loading…" : `Show more ${active.noun}`}
            </button>
          ) : (
            <p className="text-muted">
              That&apos;s all {current.results.length} upcoming {active.noun} listed{tab === "game" ? " with a release date in the next 12 months" : ""}.
            </p>
          )}
          {current.moreError && (
            <p role="alert" className="font-bold text-accent">
              Couldn&apos;t load more: {current.moreError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const GRID = "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 lg:gap-x-6 gap-y-10";

const SORT_PHRASE: Record<DiscoverSort, string> = {
  popular: "most popular first",
  soonest: "soonest first",
  latest: "furthest away first",
  title: "from A to Z",
};

/** "Show first [Most popular v]": the order of the posters. */
function SortPicker({ value, onChange }: { value: DiscoverSort; onChange: (s: DiscoverSort) => void }) {
  return (
    <label className="flex items-center gap-2">
      <span className="text-muted">Order</span>
      <span className="relative">
        <select
          value={value}
          onChange={(e) => isDiscoverSort(e.target.value) && onChange(e.target.value)}
          className="field-sizing-content min-h-11 appearance-none rounded-md bg-raise pl-3.5 pr-9 font-bold cursor-pointer transition-colors hover:bg-raise focus-visible:outline-offset-0 [&>option]:bg-paper [&>option]:text-ink"
        >
          {DISCOVER_SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <svg viewBox="0 0 10 6" className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-2.5 text-ink" aria-hidden>
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </span>
    </label>
  );
}
