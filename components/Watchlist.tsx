"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { HORIZON_ORDER, HORIZON_TITLES, canLead, horizonOf, pickHero, sortValue, type Horizon } from "@/lib/dates";
import type { KeyStatus, MediaType, ReleaseItem } from "@/lib/types";
import { GroupHeading, TypeIcon } from "./bits";
import { ITEM_UPDATED_EVENT } from "./NotesEditor";
import { hasTag, tagsInUse } from "@/lib/notes";
import { NextUpHero } from "./NextUpHero";
import { REGION_EVENT, type RegionChange } from "./RegionPicker";
import { ReleaseCard } from "./ReleaseCard";
import { SearchPanel } from "./SearchPanel";
import { SetupNotice } from "./SetupNotice";
import { useNow } from "./useNow";

type Filter = "all" | MediaType;
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "movie", label: "Movies" },
  { value: "tv", label: "TV" },
  { value: "game", label: "Games" },
];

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

  // A note or tags were saved in the details panel.
  useEffect(() => {
    const onUpdated = (e: Event) => {
      const item = (e as CustomEvent<ReleaseItem>).detail;
      setItems((prev) => prev?.map((i) => (i.key === item.key ? item : i)) ?? prev);
    };
    window.addEventListener(ITEM_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(ITEM_UPDATED_EVENT, onUpdated);
  }, []);

  const watchKeys = useMemo(() => new Set((items ?? []).map((i) => i.key)), [items]);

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
  const groups = new Map<Horizon, ReleaseItem[]>();
  if (now !== null) {
    const pick = pickHero(sorted, pinnedKey, now);
    hero = pick?.item;
    heroPinned = pick?.pinned ?? false;
    for (const item of sorted) {
      if (item === hero) continue;
      const h = horizonOf(item, now);
      groups.set(h, [...(groups.get(h) ?? []), item]);
    }
    // Most recently released first.
    groups.get("released")?.reverse();
  }

  let rowIndex = 0;

  return (
    <div className="flex flex-col gap-8 pt-8 sm:pt-10">
      {status && <SetupNotice status={status} />}
      <SearchPanel watchKeys={watchKeys} onAdded={added} />

      {loadError && (
        <p className="border-2 border-accent p-4 font-bold text-accent">
          Couldn&apos;t load your watchlist: {loadError}
        </p>
      )}

      {items === null || now === null ? (
        !loadError && <p className="text-faint">Loading your watchlist…</p>
      ) : items.length === 0 ? (
        <section className="py-12 sm:py-20 max-w-3xl">
          <h2 className="headline text-6xl sm:text-8xl">
            No countdowns running yet<span className="text-accent">.</span>
          </h2>
          <p className="text-muted mt-5 text-lg max-w-xl">
            Search for a movie, show or game above and add it to start a countdown, or see what&apos;s coming up in{" "}
            <Link href="/discover" className="font-semibold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent">
              Discover
            </Link>
            .
          </p>
        </section>
      ) : (
        <>
          {hero && <NextUpHero item={hero} pinned={heroPinned} onRemove={remove} onUnpin={() => pin(null)} />}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={filter === f.value}
                  onClick={() => setFilter(f.value)}
                  className={`px-3.5 py-1.5 text-sm font-extrabold uppercase tracking-wider border-2 inline-flex items-center gap-1.5 transition-colors ${
                    filter === f.value ? "border-ink bg-ink text-paper" : "border-rule text-muted hover:border-ink hover:text-ink"
                  }`}
                >
                  {f.value !== "all" && <TypeIcon type={f.value} className="size-4" />}
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => runRefresh(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-accent disabled:opacity-60"
            >
              <svg viewBox="0 0 16 16" className={`size-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden>
                <path d="M13.5 8a5.5 5.5 0 11-1.6-3.9M13.5 2.5v3h-3" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {refreshing ? "Checking dates…" : "Check for date changes"}
            </button>
          </div>
          {allTags.length > 0 && (
            <div className="-mt-4 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by tag">
              <span className="text-xs font-bold uppercase tracking-widest text-faint mr-1">Tags</span>
              {allTags.map((t) => {
                const on = activeTag?.toLowerCase() === t.toLowerCase();
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setTagFilter(on ? null : t)}
                    className={`px-2.5 py-1 text-xs font-bold border-2 transition-colors ${
                      on ? "border-accent bg-accent text-paper" : "border-rule text-muted hover:border-ink hover:text-ink"
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          )}
          {refreshNote && (
            <p className={`text-sm font-semibold -mt-4 ${refreshNote.error ? "text-accent" : "text-ink"}`}>{refreshNote.text}</p>
          )}

          {visible.length === 0 && (
            <p className="text-muted">
              {activeTag
                ? `Nothing${filter === "all" ? "" : ` in ${FILTERS.find((f) => f.value === filter)?.label}`} tagged “${activeTag}”.`
                : `No ${FILTERS.find((f) => f.value === filter)?.label.toLowerCase()} on your list.`}
            </p>
          )}

          {HORIZON_ORDER.filter((h) => groups.get(h)?.length).map((h) => (
            <section key={h} aria-labelledby={`group-${h}`} className="mt-2">
              <GroupHeading id={`group-${h}`} title={HORIZON_TITLES[h]} count={groups.get(h)!.length} />
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-5 gap-y-10">
                {groups.get(h)!.map((item) => (
                  <ReleaseCard
                    key={item.key}
                    item={item}
                    index={rowIndex++}
                    onRemove={remove}
                    onPin={canLead(item, now!) ? () => pin(item.key) : undefined}
                  />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
