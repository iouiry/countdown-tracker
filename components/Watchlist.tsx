"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { canLead, periodOf, pickHero, sortValue, type Period } from "@/lib/dates";
import type { KeyStatus, MediaType, ReleaseItem } from "@/lib/types";
import { TypeIcon } from "./bits";
import { ITEM_UPDATED_EVENT } from "./TagsEditor";
import { hasTag, tagsInUse } from "@/lib/tags";
import { NextUpHero } from "./NextUpHero";
import { REGION_EVENT, type RegionChange } from "./RegionPicker";
import { ReleaseCard } from "./ReleaseCard";
import { SearchPanel } from "./SearchPanel";
import { SetupNotice } from "./SetupNotice";
import { useNow } from "./useNow";
import { YearAhead } from "./YearAhead";

type Filter = "all" | MediaType;
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "movie", label: "Movies" },
  { value: "tv", label: "TV" },
  { value: "game", label: "Games" },
];

const NO_ITEMS: ReleaseItem[] = [];

export function Watchlist() {
  const now = useNow();
  const [items, setItems] = useState<ReleaseItem[] | null>(null);
  const [status, setStatus] = useState<KeyStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNote, setRefreshNote] = useState<{ text: string; error: boolean } | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [pinnedKey, setPinnedKey] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState<string | null>(null);

  async function runRefresh(force: boolean) {
    setRefreshing(true);
    try {
      const r = await api.refresh(force);
      setItems(r.items);
      const notes: string[] = [];
      if (r.changed.length) notes.push(`${r.changed.length} release date${r.changed.length > 1 ? "s" : ""} moved.`);
      if (r.errors.length) notes.push(`Couldn't refresh ${r.errors.map((e) => e.title).join(", ")}. Showing saved dates.`);
      if (force && !r.changed.length && !r.errors.length) notes.push("All dates are up to date.");
      setRefreshNote(notes.length ? { text: notes.join(" "), error: r.errors.length > 0 } : null);
    } catch (e) {
      setRefreshNote({ text: `Couldn't check for date changes: ${errorMessage(e)}`, error: true });
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [list, keys] = await Promise.all([api.watchlist(), api.status()]);
        if (cancelled) return;
        setItems(list);
        setStatus(keys);
        setPinnedKey(keys.pinnedKey ?? null);
        if (list.length) await runRefresh(false);
      } catch (e) {
        if (!cancelled) setLoadError(errorMessage(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // The header's country picker re-picked movie dates: show them.
  useEffect(() => {
    const onRegion = (e: Event) => {
      const { region, items } = (e as CustomEvent<RegionChange>).detail;
      setItems(items);
      setStatus((s) => (s ? { ...s, region } : s));
    };
    window.addEventListener(REGION_EVENT, onRegion);
    return () => window.removeEventListener(REGION_EVENT, onRegion);
  }, []);

  // Tags were saved in the details panel.
  useEffect(() => {
    const onUpdated = (e: Event) => {
      const item = (e as CustomEvent<ReleaseItem>).detail;
      setItems((prev) => prev?.map((i) => (i.key === item.key ? item : i)) ?? prev);
    };
    window.addEventListener(ITEM_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(ITEM_UPDATED_EVENT, onUpdated);
  }, []);

  async function remove(item: ReleaseItem) {
    setItems((prev) => prev?.filter((i) => i.key !== item.key) ?? prev);
    try {
      setItems(await api.remove(item.key));
    } catch (e) {
      setRefreshNote({ text: `Couldn't remove ${item.title}: ${errorMessage(e)}`, error: true });
      setItems(await api.watchlist().catch(() => items));
    }
  }

  /** Pin a title to the Next Up block, or null to go back to the soonest. */
  async function pin(key: string | null) {
    const prev = pinnedKey;
    setPinnedKey(key);
    try {
      await api.setPin(key);
    } catch (e) {
      setPinnedKey(prev);
      setRefreshNote({ text: `Couldn't ${key ? "pin" : "unpin"} that title: ${errorMessage(e)}`, error: true });
    }
  }

  const added = (item: ReleaseItem) =>
    setItems((prev) => (prev?.some((i) => i.key === item.key) ? prev : [...(prev ?? []), item]));

  const allTags = tagsInUse(items ?? []);
  // A tag that's no longer on any item stops filtering.
  const activeTag = tagFilter && allTags.some((t) => t.toLowerCase() === tagFilter.toLowerCase()) ? tagFilter : null;
  const visible = (items ?? []).filter(
    (i) => (filter === "all" || i.type === filter) && (!activeTag || hasTag(i, activeTag)),
  );
  const sorted = [...visible].sort((a, b) => sortValue(a) - sortValue(b));

  let hero: ReleaseItem | undefined;
  let heroPinned = false;
  const byPeriod = new Map<string, Period & { items: ReleaseItem[] }>();
  if (now !== null) {
    const pick = pickHero(sorted, pinnedKey, now);
    hero = pick?.item;
    heroPinned = pick?.pinned ?? false;
    for (const item of sorted) {
      if (item === hero) continue;
      const period = periodOf(item, now);
      const group = byPeriod.get(period.key);
      if (group) group.items.push(item);
      else byPeriod.set(period.key, { ...period, items: [item] });
    }
    // Most recently released first.
    byPeriod.get("released")?.items.reverse();
  }

  const periods = [...byPeriod.values()].sort((a, b) => a.order - b.order);
  const wall = periods.flatMap((p) => p.items);
  const countOf = (f: Filter) => (items ?? []).filter((i) => f === "all" || i.type === f).length;

  return (
    <div>
      <h1 className="sr-only">Your watchlist</h1>
      <div className="wrap flex flex-col gap-4 pb-4">
        {status && <SetupNotice status={status} />}
        <SearchPanel items={items ?? NO_ITEMS} onAdded={added} />
        {loadError && (
          <p className="rounded-md bg-accent-soft p-4 font-bold text-accent">
            Couldn&apos;t load your watchlist: {loadError}
          </p>
        )}
      </div>

      {items === null || now === null ? (
        !loadError && <LoadingWall />
      ) : items.length === 0 ? (
        <section className="wrap py-16 sm:py-28">
          <h2 className="headline text-5xl sm:text-7xl max-w-[14ch] text-balance">Nothing to wait for yet</h2>
          <p className="text-muted mt-5 text-lg max-w-xl">
            Search for a movie, show or game above and add it to start its countdown, or pick one from what&apos;s coming up.
          </p>
          <Link href="/discover" className="btn btn-solid mt-6">
            Open Discover
          </Link>
        </section>
      ) : (
        <>
          {hero && <NextUpHero item={hero} pinned={heroPinned} onRemove={remove} onUnpin={() => pin(null)} />}
          {wall.length > 0 && (
            <YearAhead items={wall} hero={hero} now={now} periods={periods.map((p) => ({ key: p.key, title: p.title, count: p.items.length }))} />
          )}

          <div className="wrap">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 py-5">
              <div className="flex flex-wrap" role="group" aria-label="Show">
                {FILTERS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    aria-pressed={filter === f.value}
                    onClick={() => setFilter(f.value)}
                    className={`btn ${filter === f.value ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
                  >
                    {f.value !== "all" && <TypeIcon type={f.value} className="size-4 max-sm:hidden" />}
                    {f.label}
                    <span className="text-sm font-medium opacity-70">{countOf(f.value)}</span>
                  </button>
                ))}
              </div>
              {allTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 sm:border-l-[1.5px] border-rule sm:pl-4" role="group" aria-label="Filter by tag">
                  {allTags.map((t) => {
                    const on = activeTag?.toLowerCase() === t.toLowerCase();
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setTagFilter(on ? null : t)}
                        className={`btn px-3 text-sm ${on ? "bg-live text-on-live" : "bg-raise text-muted hover:text-ink"}`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              )}
              <button type="button" onClick={() => runRefresh(true)} disabled={refreshing} className="btn text-sm text-muted hover:text-ink sm:ml-auto max-sm:px-3">
                <svg viewBox="0 0 16 16" className={`size-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden>
                  <path d="M13.5 8a5.5 5.5 0 11-1.6-3.9M13.5 2.5v3h-3" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {refreshing ? "Checking dates…" : "Check for date changes"}
              </button>
            </div>
            {refreshNote && (
              <p role="status" className={`pb-4 text-sm font-semibold ${refreshNote.error ? "text-accent" : ""}`}>
                {refreshNote.text}
              </p>
            )}

            {visible.length === 0 && (
              <p className="py-8 text-muted">
                {activeTag
                  ? `Nothing${filter === "all" ? "" : ` in ${FILTERS.find((f) => f.value === filter)?.label}`} tagged “${activeTag}”.`
                  : `No ${FILTERS.find((f) => f.value === filter)?.label.toLowerCase()} on your list.`}
              </p>
            )}

            {/* One continuous wall: each period's name sits on its first poster's rail, so no row is left half empty. */}
            <div className={`${WALL} gap-y-10`}>
              {periods.map((p) =>
                p.items.map((item, i) => (
                  <ReleaseCard
                    key={item.key}
                    item={item}
                    index={wall.indexOf(item)}
                    soon={p.key === "week"}
                    period={i === 0 ? { id: `period-${p.key}`, title: p.title, count: p.items.length } : undefined}
                    onRemove={remove}
                    onPin={canLead(item, now) ? () => pin(item.key) : undefined}
                  />
                )),
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const WALL = "wall grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

/** The page's shape while the list loads, so nothing jumps when it arrives. */
function LoadingWall() {
  return (
    <div role="status" aria-label="Loading your watchlist">
      <div className="skeleton h-[43rem] rounded-none lg:h-[clamp(34rem,calc(100svh-16rem),46rem)]" />
      <div className={`wrap mt-40`}>
        <div className={WALL}>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton aspect-[2/3]" />
          ))}
        </div>
      </div>
    </div>
  );
}
