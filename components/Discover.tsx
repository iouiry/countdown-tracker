"use client";

import { useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { formatRelease } from "@/lib/dates";
import type { MediaType, ReleaseItem, SearchResult } from "@/lib/types";
import { AddButton } from "./AddButton";
import { Poster, TypeIcon } from "./bits";
import { RelativeDate } from "./Countdown";

const TABS: { value: MediaType; label: string; blurb: string }[] = [
  { value: "movie", label: "Movies", blurb: "Popular movies opening in theaters soon." },
  { value: "tv", label: "TV", blurb: "New series premiering soon." },
  { value: "game", label: "Games", blurb: "The most anticipated games of the next 12 months." },
];

type TabState = { results: SearchResult[] } | { error: string };

export function Discover() {
  const [tab, setTab] = useState<MediaType>("movie");
  const [data, setData] = useState<Partial<Record<MediaType, TabState>>>({});
  const [items, setItems] = useState<ReleaseItem[]>([]);

  useEffect(() => {
    api.watchlist().then(setItems, () => undefined);
  }, []);

  useEffect(() => {
    if (data[tab]) return;
    let cancelled = false;
    api.discover(tab).then(
      (results) => !cancelled && setData((d) => ({ ...d, [tab]: { results } })),
      (e) => !cancelled && setData((d) => ({ ...d, [tab]: { error: errorMessage(e) } })),
    );
    return () => {
      cancelled = true;
    };
  }, [tab, data]);

  const watchKeys = useMemo(() => new Set(items.map((i) => i.key)), [items]);
  const current = data[tab];
  const active = TABS.find((t) => t.value === tab)!;

  return (
    <div className="flex flex-col gap-8 pt-8 sm:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="headline text-4xl sm:text-6xl leading-[0.95]">
            Coming up next<span className="text-accent">.</span>
          </h1>
          <p className="text-muted mt-3 text-lg">{active.blurb}</p>
        </div>
        <div className="flex gap-1 rounded-full bg-ink p-1" role="tablist" aria-label="Category">
          {TABS.map((t) => (
            <button
              key={t.value}
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
              className={`px-4 py-1.5 rounded-full inline-flex items-center gap-2 text-sm font-semibold transition-colors ${
                tab === t.value ? "bg-accent text-paper" : "text-paper-muted hover:text-paper"
              }`}
            >
              <TypeIcon type={t.value} className="size-4" />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t-2 border-ink" />

      {!current && <p className="text-faint">Loading upcoming {active.label.toLowerCase()}…</p>}
      {current && "error" in current && (
        <p className="rounded-2xl border-2 border-accent p-4 font-semibold text-accent">{current.error}</p>
      )}
      {current && "results" in current && current.results.length === 0 && (
        <p className="text-muted">Nothing upcoming found right now.</p>
      )}
      {current && "results" in current && (
        <ul key={tab} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-5 gap-y-10">
          {current.results.map((r, i) => (
            <li key={r.key} className="rise group flex flex-col gap-3" style={{ "--i": Math.min(i, 15) } as React.CSSProperties}>
              <div className="relative">
                <Poster
                  src={r.posterUrl}
                  title={r.title}
                  className="w-full aspect-[2/3] rounded-lg transition-transform duration-300 group-hover:-rotate-1 group-hover:-translate-y-1"
                />
                {/* Red date sticker, slapped over the poster's bottom edge. */}
                <span className="absolute -bottom-3 left-2 -rotate-2 rounded-md bg-accent px-2.5 py-1 text-paper numerals text-lg leading-none shadow-[3px_3px_0_var(--ink)]">
                  <RelativeDate date={r.releaseDate} precision={r.precision} />
                </span>
              </div>
              <div className="min-w-0 mt-2">
                <p className="font-bold leading-snug line-clamp-2" title={r.title}>
                  {r.title}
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
    </div>
  );
}
