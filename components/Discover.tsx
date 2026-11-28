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
    <div className="flex flex-col gap-8 pt-8 sm:pt-10">
      <div>
        <p className="font-display text-xs text-pulse">Incoming</p>
        <h1 className="font-display font-bold text-3xl sm:text-5xl leading-tight mt-3 [font-stretch:85%]">
          Coming up next
        </h1>
        <p className="text-muted mt-3">{active.blurb}</p>
      </div>

      <div className="flex gap-1 self-start rounded-full border border-line bg-panel p-1 backdrop-blur-md" role="tablist" aria-label="Category">
        {TABS.map((t) => (
          <button
            key={t.value}
            role="tab"
            aria-selected={tab === t.value}
            onClick={() => setTab(t.value)}
            className={`px-4 py-1.5 rounded-full inline-flex items-center gap-2 text-sm transition-colors ${
              tab === t.value ? "bg-pulse text-midnight font-semibold" : "text-muted hover:text-signal"
            }`}
          >
            <TypeIcon type={t.value} className="size-4" />
            {t.label}
          </button>
        ))}
      </div>

      {!current && <p className="font-display text-sm text-faint">Scanning upcoming {active.label.toLowerCase()}…</p>}
      {current && "error" in current && (
        <p className="rounded-xl border border-line bg-panel p-4 text-danger">{current.error}</p>
      )}
      {current && "results" in current && current.results.length === 0 && (
        <p className="text-muted">Nothing upcoming found right now.</p>
      )}
      {current && "results" in current && (
        <ul key={tab} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-8">
          {current.results.map((r, i) => (
            <li key={r.key} className="rise group flex flex-col gap-3" style={{ "--i": Math.min(i, 15) } as React.CSSProperties}>
              <div className="relative overflow-hidden rounded-xl border border-line transition-[transform,border-color,box-shadow] duration-300 group-hover:-translate-y-1 group-hover:border-pulse-line group-hover:shadow-[0_20px_40px_-20px_rgb(0_209_178/0.5)]">
                <Poster src={r.posterUrl} title={r.title} className="w-full aspect-[2/3]" />
                <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-abyss via-abyss/80 to-transparent px-3 pt-10 pb-2.5">
                  <p className="readout numerals font-semibold text-lg leading-none [font-stretch:85%]">
                    <RelativeDate date={r.releaseDate} precision={r.precision} />
                  </p>
                </div>
              </div>
              <div className="min-w-0">
                <p className="font-medium leading-snug line-clamp-2" title={r.title}>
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
