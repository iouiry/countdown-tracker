"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { countdownParts, countdownTarget, formatRelease } from "@/lib/dates";
import { tagsInUse } from "@/lib/tags";
import type { ItemDetails, ReleaseItem, SearchResult } from "@/lib/types";
import { AddButton } from "./AddButton";
import { Poster, TYPE_NAMES, TypeIcon } from "./bits";
import { HmsCountdown } from "./Countdown";
import { openDetails, runtime, TrailerPlayer, WhereToWatch, type DetailsTarget, type Load } from "./DetailsPanel";
import { REGION_EVENT } from "./RegionPicker";
import { TagsEditor } from "./TagsEditor";
import { useNow } from "./useNow";

type Loaded = { details: ItemDetails; release: ReleaseItem | null } | { error: string } | null;

/**
 * A search result's details, shown under the search bar in place of the
 * results: enough to decide whether to add it. Cast and the big trailer are
 * in the details panel ("Full details").
 */
export function SearchDetails({
  result,
  item,
  items,
  onAdded,
  onBack,
}: {
  result: SearchResult;
  /** The saved item, when it's on the watchlist. */
  item: ReleaseItem | undefined;
  items: ReleaseItem[];
  onAdded: (item: ReleaseItem) => void;
  onBack: () => void;
}) {
  const [loaded, setLoaded] = useState<Loaded>(null);
  /** Goes up when the country changes: dates and where to watch depend on it. */
  const [regionChanges, setRegionChanges] = useState(0);
  /** Goes up when the big panel opens, which stops the video here. */
  const [panelOpens, setPanelOpens] = useState(0);
  const backRef = useRef<HTMLButtonElement>(null);
  const now = useNow();

  useEffect(() => backRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    let cancelled = false;
    api.detailsWithRelease(result.key).then(
      (r) => !cancelled && setLoaded(r),
      (e) => !cancelled && setLoaded({ error: errorMessage(e) }),
    );
    return () => {
      cancelled = true;
    };
  }, [result.key, regionChanges]);

  useEffect(() => {
    const onRegion = () => {
      setLoaded(null);
      setRegionChanges((n) => n + 1);
    };
    window.addEventListener(REGION_EVENT, onRegion);
    return () => window.removeEventListener(REGION_EVENT, onRegion);
  }, []);

  const details = loaded && "details" in loaded ? loaded.details : null;
  const load: Load = loaded && { key: result.key, ...loaded };
  // The watchlist's date, not the search's: it's the one you get after Add.
  const release = item ?? (loaded && "release" in loaded ? loaded.release : null);
  const target: DetailsTarget = {
    ...result,
    ...(release ?? {}),
    onWatchlist: item !== undefined,
  };
  const countdown = release && countdownTarget(release);
  const ahead = countdown && now !== null && countdown.getTime() > now;

  const facts = [
    TYPE_NAMES[result.type],
    details?.runtimeMinutes ? runtime(details.runtimeMinutes, result.type) : null,
    details?.genres.slice(0, 3).join(", ") || null,
  ].filter(Boolean);

  return (
    <div role="region" aria-label={`Details: ${result.title}`} className="border-2 border-ink bg-paper shadow-[6px_6px_0_var(--accent)]">
      <div className="flex items-center justify-between gap-3 border-b-2 border-ink p-2">
        <button
          ref={backRef}
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-2 py-1.5 text-sm font-extrabold uppercase tracking-wider hover:text-accent"
        >
          <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
            <path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="square" />
          </svg>
          Back to results
        </button>
        <AddButton result={result} onList={item !== undefined} onAdded={onAdded} className="pr-1 items-end" />
      </div>

      <div className="grid gap-6 p-4 sm:p-6 md:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <header className="flex items-start gap-4 sm:gap-5">
            <Poster src={target.posterUrl} title={result.title} className="w-24 sm:w-36 aspect-[2/3] shrink-0 rounded-sm" />
            <div className="flex min-w-0 flex-col gap-2">
              <h2 className="headline text-3xl sm:text-5xl text-balance break-words">{result.title}</h2>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                <TypeIcon type={result.type} className="size-4 text-accent" />
                {facts.map((f) => (
                  <span key={f}>{f}</span>
                ))}
              </p>
              {release ? (
                <>
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-bold">{formatRelease(release.releaseDate, release.precision)}</span>
                    {release.releaseLabel && <span className="text-sm text-faint">{release.releaseLabel}</span>}
                  </p>
                  {ahead ? (
                    <p className="inline-flex items-baseline gap-2 text-accent">
                      <span className="numerals text-3xl leading-none">
                        {countdownParts(countdown, now).days}
                        <span className="text-sm font-medium ml-0.5">d</span>
                      </span>
                      <HmsCountdown target={countdown} className="text-3xl" />
                    </p>
                  ) : (
                    release.status === "released" && <p className="font-bold text-accent">Out now</p>
                  )}
                </>
              ) : loaded ? (
                <p className="text-sm text-muted">
                  {result.subtitle}. The exact date couldn&apos;t be checked.
                </p>
              ) : (
                <p className="text-faint">Checking the date…</p>
              )}
            </div>
          </header>

          {!loaded && <p className="text-faint">Loading details…</p>}
          {loaded && "error" in loaded && (
            <p className="border-2 border-accent p-4 font-bold text-accent">Couldn&apos;t load the details: {loaded.error}</p>
          )}
          {details && (
            <p className={`leading-relaxed max-w-[65ch] whitespace-pre-line line-clamp-6 ${details.overview ? "" : "text-muted"}`}>
              {details.overview || "No story listed yet."}
            </p>
          )}
          {details && details.credits.length > 0 && (
            <dl className="flex flex-wrap gap-x-8 gap-y-3">
              {details.credits.map((c) => (
                <div key={c.label}>
                  <dt className="text-xs font-bold uppercase tracking-widest text-faint">{c.label}</dt>
                  <dd className="font-semibold">{c.names.join(", ")}</dd>
                </div>
              ))}
            </dl>
          )}
          {item && (
            <div className="max-w-2xl">
              <TagsEditor itemKey={item.key} initialTags={item.tags ?? []} knownTags={tagsInUse(items)} />
            </div>
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-5">
          {!(loaded && "error" in loaded) && (
            <TrailerPlayer key={panelOpens} compact load={load} title={result.title} backdropUrl={target.backdropUrl ?? null} />
          )}
          {details && <WhereToWatch details={details} target={target} />}
          <button
            type="button"
            onClick={() => {
              setPanelOpens((n) => n + 1);
              openDetails(target);
            }}
            className="border-2 border-ink px-3 py-2 text-sm font-extrabold uppercase tracking-wider hover:bg-ink hover:text-paper"
          >
            Full details
          </button>
        </aside>
      </div>
    </div>
  );
}
