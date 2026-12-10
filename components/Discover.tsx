"use client";

import { openDetails } from "./DetailsPanel";
import { useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { formatRelease } from "@/lib/dates";
import type { MediaType, ReleaseItem, SearchResult } from "@/lib/types";
import { AddButton } from "./AddButton";
import { Poster, TypeIcon } from "./bits";
import { SlideHighlight } from "./SlideHighlight";
import { Tilt } from "./Tilt";
import { RelativeDate } from "./Countdown";
import { REGION_EVENT, type RegionChange } from "./RegionPicker";

const TABS: { value: MediaType; label: string; blurb: string }[] = [
  { value: "movie", label: "Movies", blurb: "Popular movies opening in theaters soon." },
  { value: "tv", label: "TV", blurb: "New series premiering soon." },
  { value: "game", label: "Games", blurb: "The most anticipated games of the next 12 months." },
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
    api.discover(tab).then(
      (r) =>
        !cancelled &&
        setData((d) => ({ ...d, [tab]: { results: r.results, worldwide: r.worldwide, page: 1, hasMore: r.hasMore } })),
      (e) => !cancelled && setData((d) => ({ ...d, [tab]: { error: errorMessage(e) } })),
    );
    return () => {
      cancelled = true;
    };
  }, [tab, data]);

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
      </div>

      <div className="border-t-2 border-ink" />

      {!current && <p className="text-faint">Loading upcoming {active.label.toLowerCase()}…</p>}
      {current && "error" in current && (
        <p className="border-2 border-accent p-4 font-bold text-accent">{current.error}</p>
      )}
      {current && "results" in current && current.results.length === 0 && (
        <p className="text-muted">Nothing upcoming found right now.</p>
      )}
      {current && "results" in current && (
        <ul key={tab} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-5 gap-y-10">
          {current.results.map((r, i) => (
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
              {current.loadingMore ? "Loading…" : `Load more ${active.label.toLowerCase()}`}
            </button>
          ) : (
            <p className="text-sm text-faint">
              That&apos;s all {current.results.length} upcoming {active.label.toLowerCase()} listed{tab === "game" ? " with a release date in the next 12 months" : ""}.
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
