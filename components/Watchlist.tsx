"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { canLead, periodOf, pickHero, sortValue, type Period } from "@/lib/dates";
import type { KeyStatus, MediaType, ReleaseItem } from "@/lib/types";
import { TypeIcon } from "./bits";
import { HowItWorks } from "./HowItWorks";
import { applyListChange, LIST_EVENT, removeTitle, SHOW_TITLE_EVENT, showFirst, titleId, type ListChange } from "./list-events";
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
  { value: "all", label: "Everything" },
  { value: "movie", label: "Movies" },
  { value: "tv", label: "TV shows" },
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
  /** Element id of a title to scroll to once it's on the page ("Show me"). */
  const [reveal, setReveal] = useState<string | null>(null);

  async function runRefresh(force: boolean) {
    setRefreshing(true);
    try {
      const r = await api.refresh(force);
      setItems(r.items);
      const notes: string[] = [];
      if (r.changed.length) notes.push(`${r.changed.length} release date${r.changed.length > 1 ? "s" : ""} changed.`);
      if (r.errors.length) notes.push(`Couldn't refresh ${r.errors.map((e) => e.title).join(", ")}. Showing saved dates.`);
      if (force && !r.changed.length && !r.errors.length) notes.push("All dates are still right.");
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

  // Added, removed, brought back or put at the top, from anywhere in the app.
  useEffect(() => {
    const onList = (e: Event) => {
      const change = (e as CustomEvent<ListChange>).detail;
      setItems((prev) => applyListChange(prev ?? [], change));
      if (change.pinnedKey !== undefined) setPinnedKey(change.pinnedKey);
    };
    const show = (id: string) => {
      setFilter("all");
      setTagFilter(null);
      setReveal(id);
    };
    const onShow = (e: Event) => show(titleId((e as CustomEvent<string>).detail));
    window.addEventListener(LIST_EVENT, onList);
    window.addEventListener(SHOW_TITLE_EVENT, onShow);
    // Arrived from "Show me" on the other page.
    const hash = window.location.hash.slice(1);
    const frame = hash.startsWith("title-") ? requestAnimationFrame(() => show(hash)) : 0;
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener(LIST_EVENT, onList);
      window.removeEventListener(SHOW_TITLE_EVENT, onShow);
    };
  }, []);

  const ready = items !== null && now !== null;
  useEffect(() => {
    if (!reveal || !ready) return;
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(reveal);
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el?.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
      // The outline shows which one it is.
      el?.querySelector<HTMLElement>("h2 button, h3 button")?.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
      setReveal(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [reveal, ready]);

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
      <h1 className="sr-only">My list</h1>
      <div className="wrap flex flex-col gap-4 pb-4">
        {status && <SetupNotice status={status} />}
        <SearchPanel items={items ?? NO_ITEMS} />
        {loadError && (
          <p className="rounded-md bg-accent-soft p-4 font-bold text-accent">
            Couldn&apos;t load your list: {loadError}
          </p>
        )}
      </div>

      {items === null || now === null ? (
        !loadError && <LoadingWall />
      ) : items.length === 0 ? (
        <section className="wrap flex flex-col gap-8 py-10 sm:py-16">
          <h2 className="headline text-5xl sm:text-7xl max-w-[14ch] text-balance">What are you waiting for?</h2>
          <HowItWorks />
          <Link href="/discover" className="btn btn-solid min-h-14 self-start px-7 text-lg">
            See what&apos;s coming soon
          </Link>
        </section>
      ) : (
        <>
          {hero && <NextUpHero item={hero} pinned={heroPinned} onRemove={removeTitle} onUnpin={() => showFirst(null)} />}
          {wall.length > 0 && (
            <YearAhead items={wall} hero={hero} now={now} periods={periods.map((p) => ({ key: p.key, title: p.title, count: p.items.length }))} />
          )}

          <div className="wrap">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-2 py-5">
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
                <div className="flex flex-wrap items-center gap-1.5 sm:border-l-[1.5px] border-rule sm:pl-4" role="group" aria-label="Show only one of your tags">
                  <span className="mr-1 text-muted">Your tags:</span>
                  {allTags.map((t) => {
                    const on = activeTag?.toLowerCase() === t.toLowerCase();
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setTagFilter(on ? null : t)}
                        className={`btn px-3.5 ${on ? "bg-live text-on-live" : "bg-raise text-muted hover:text-ink"}`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              )}
              <button type="button" onClick={() => runRefresh(true)} disabled={refreshing} className="btn text-muted hover:text-ink sm:ml-auto max-sm:px-3">
                <svg viewBox="0 0 16 16" className={`size-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden>
                  <path d="M13.5 8a5.5 5.5 0 11-1.6-3.9M13.5 2.5v3h-3" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {refreshing ? "Checking dates…" : "Check if dates changed"}
              </button>
            </div>
            {refreshNote && (
              <p role="status" className={`pb-4 font-semibold ${refreshNote.error ? "text-accent" : ""}`}>
                {refreshNote.text}
              </p>
            )}

            {visible.length === 0 && (
              <div className="flex flex-col items-start gap-4 py-8 text-lg">
                <p>
                {activeTag
                  ? `Nothing${filter === "all" ? "" : ` in ${FILTERS.find((f) => f.value === filter)?.label}`} tagged “${activeTag}”.`
                  : `No ${FILTERS.find((f) => f.value === filter)?.label.replace(/^[MG]/, (c) => c.toLowerCase())} on your list yet.`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFilter("all");
                    setTagFilter(null);
                  }}
                  className="btn btn-solid"
                >
                  Show everything
                </button>
              </div>
            )}

            {wall.length > 0 && <p className="pb-6 text-lg text-muted">Choose a poster to read about it, play the trailer or remove it.</p>}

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
                    onRemove={removeTitle}
                    onPin={canLead(item, now) ? () => showFirst(item) : undefined}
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
    <div role="status" aria-label="Loading your list">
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
