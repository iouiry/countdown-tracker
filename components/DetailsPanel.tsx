"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { canLead, countdownTarget, formatRelease } from "@/lib/dates";
import { regionName } from "@/lib/regions";
import { plainLabel } from "@/lib/wording";
import type { DatePrecision, ItemDetails, MediaType, ReleaseItem, Trailer, WatchProvider } from "@/lib/types";
import { AddButton } from "./AddButton";
import { Poster, TYPE_NAMES, TypeIcon } from "./bits";
import { FullCountdown } from "./Countdown";
import { applyListChange, LIST_EVENT, removeTitle, showFirst, type ListChange } from "./list-events";
import { TagsEditor } from "./TagsEditor";
import { useDialog } from "./useDialog";
import { useNow } from "./useNow";
import { tagsInUse } from "@/lib/tags";

/** What the panel can show straight away, before the details load. */
export interface DetailsTarget {
  key: string;
  type: MediaType;
  sourceId: string;
  title: string;
  posterUrl: string | null;
  releaseDate: string | null;
  precision: DatePrecision;
  releaseLabel?: string;
  /** Wide artwork, shown where the video goes when there's no trailer. */
  backdropUrl?: string | null;
  /** On the watchlist: then your tags can be edited here. */
  onWatchlist?: boolean;
  tags?: string[];
}

const OPEN_EVENT = "open-details";

/** Open the details panel for a title (on the watchlist or not). */
export function openDetails(target: DetailsTarget) {
  window.dispatchEvent(new CustomEvent<DetailsTarget>(OPEN_EVENT, { detail: target }));
}

export type Load = { key: string; details: ItemDetails } | { key: string; error: string } | null;

/**
 * Mounted once in the layout. A native modal <dialog>, so Esc closes it and
 * focus stays inside; clicking the dimmed backdrop closes it too.
 */
export function DetailsHost() {
  const [target, setTarget] = useState<DetailsTarget | null>(null);
  const [load, setLoad] = useState<Load>(null);
  /** Your list and the title at its top, to offer Add, Remove and "Put at the top". */
  const [list, setList] = useState<ReleaseItem[]>([]);
  const [topKey, setTopKey] = useState<string | null>(null);
  const dialog = useDialog(() => setTarget(null));
  const openDialog = dialog.open;

  useEffect(() => {
    const onOpen = (e: Event) => {
      const t = (e as CustomEvent<DetailsTarget>).detail;
      setTarget(t);
      openDialog();
      Promise.all([api.watchlist(), api.status()]).then(
        ([items, status]) => {
          setList(items);
          setTopKey(status.pinnedKey ?? null);
        },
        () => undefined,
      );
      api.details(t.key).then(
        (details) => setLoad({ key: t.key, details }),
        (err) => setLoad({ key: t.key, error: errorMessage(err) }),
      );
    };
    const onList = (e: Event) => {
      const change = (e as CustomEvent<ListChange>).detail;
      setList((prev) => applyListChange(prev, change));
      if (change.pinnedKey !== undefined) setTopKey(change.pinnedKey);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    window.addEventListener(LIST_EVENT, onList);
    return () => {
      window.removeEventListener(OPEN_EVENT, onOpen);
      window.removeEventListener(LIST_EVENT, onList);
    };
  }, [openDialog]);

  const current = load && target && load.key === target.key ? load : null;
  const saved = target ? list.find((i) => i.key === target.key) : undefined;

  return (
    <dialog
      {...dialog.props}
      aria-label={target?.title ?? "Details"}
      className="details-panel m-auto w-[min(64rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain bg-paper text-ink rounded-md p-0"
    >
      {target && (
        // key: a fresh panel (and a stopped video) for every title.
        <Panel
          key={target.key}
          target={{ ...target, ...saved, onWatchlist: saved !== undefined || target.onWatchlist }}
          saved={saved}
          atTop={topKey === target.key}
          load={current}
          knownTags={tagsInUse(list)}
          onClose={dialog.close}
        />
      )}
    </dialog>
  );
}

function Panel({
  target,
  saved,
  atTop,
  load,
  knownTags,
  onClose,
}: {
  target: DetailsTarget;
  /** The title as it is on your list. */
  saved: ReleaseItem | undefined;
  /** You put it at the top of your list. */
  atTop: boolean;
  load: Load;
  knownTags: string[];
  onClose: () => void;
}) {
  const details = load && "details" in load ? load.details : null;
  const now = useNow();
  const countdown = countdownTarget(target);
  const ahead = countdown && now !== null && countdown.getTime() > now;

  const facts = [
    TYPE_NAMES[target.type],
    details?.runtimeMinutes ? runtime(details.runtimeMinutes, target.type) : null,
    details?.genres.slice(0, 3).join(", ") || null,
  ].filter(Boolean);

  return (
    <div className="relative">
      {/* Stays in reach however far you scroll. */}
      <div className="pointer-events-none sticky top-0 z-10 flex h-0 justify-end">
        <button type="button" onClick={onClose} className="btn pointer-events-auto mt-3 mr-3 border-[1.5px] border-[#f4f5fa]/50 bg-[#0f1432] text-on-live shadow-[0_2px_12px_rgb(15_20_50/0.5)] hover:bg-live">
          <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          Close
        </button>
      </div>

      <TrailerPlayer load={load} title={target.title} backdropUrl={target.backdropUrl ?? null} />

      <div className="p-5 sm:p-8 flex flex-col gap-8">
        <header className="flex gap-5 items-start">
          <Poster src={target.posterUrl} title={target.title} className="hidden sm:block w-28 aspect-[2/3] shrink-0 rounded-sm -mt-20 ring-4 ring-paper relative" />
          <div className="min-w-0 flex flex-col gap-2">
            <h2 className="headline text-4xl sm:text-5xl text-balance">{target.title}</h2>
            {details?.tagline && <p className="text-lg text-muted">{details.tagline}</p>}
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
              <TypeIcon type={target.type} className="size-4 text-accent" />
              {facts.map((f) => (
                <span key={f}>{f}</span>
              ))}
            </p>
            <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="text-lg font-bold">{formatRelease(target.releaseDate, target.precision)}</span>
              {target.releaseLabel && <span className="text-muted">{plainLabel(target.releaseLabel, saved?.region)}</span>}
            </p>
            {ahead && <FullCountdown target={countdown} className="text-accent" />}
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-2">
          <AddButton result={target} onList={target.onWatchlist ?? false} className={target.onWatchlist ? "mr-3" : ""} />
          {saved && now !== null && canLead(saved, now) && (
            <button type="button" onClick={() => showFirst(atTop ? null : saved)} className="btn btn-line">
              {atTop ? "Don't keep at top" : "Put at the top of my list"}
            </button>
          )}
          {saved && (
            <button
              type="button"
              onClick={() => {
                onClose();
                removeTitle(saved);
              }}
              className="btn btn-line"
            >
              Remove from my list
            </button>
          )}
        </div>

        {/* One fixed spot, so it never remounts (and loses a half-typed tag) when the details arrive. */}
        {target.onWatchlist && (
          <div className="max-w-2xl">
            <TagsEditor itemKey={target.key} initialTags={target.tags ?? []} knownTags={knownTags} />
          </div>
        )}

        {load && "error" in load && (
          <p className="rounded-md bg-accent-soft p-4 font-bold text-accent">Couldn&apos;t load the details: {load.error}</p>
        )}
        {!load && <p className="text-faint">Loading details…</p>}

        {details && (
          <div className="grid gap-8 md:grid-cols-[1fr_18rem]">
            <div className="flex flex-col gap-6 min-w-0">
              {details.overview && (
                <section>
                  <h3 className="text-lg font-bold">Story</h3>
                  <p className="mt-2 leading-relaxed max-w-[65ch] whitespace-pre-line line-clamp-[12]">{details.overview}</p>
                </section>
              )}
              {details.credits.length > 0 && (
                <dl className="flex flex-wrap gap-x-8 gap-y-3">
                  {details.credits.map((c) => (
                    <div key={c.label}>
                      <dt className="text-faint">{c.label}</dt>
                      <dd className="font-semibold">{c.names.join(", ")}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {details.cast.length > 0 && (
                <section>
                  <h3 className="text-lg font-bold">Cast</h3>
                  <ul className="mt-3 grid grid-cols-1 min-[26rem]:grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4">
                    {details.cast.map((c) => (
                      <li key={c.name} className="flex items-center gap-3 min-w-0">
                        <Poster src={c.photoUrl} title={c.name} className="size-12 shrink-0 rounded-full" />
                        <span className="min-w-0">
                          <span className="block font-bold leading-tight">{c.name}</span>
                          {c.character && <span className="block text-sm text-faint leading-tight">{c.character}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <aside className="flex flex-col gap-6">
              <WhereToWatch details={details} target={target} />
              <section className="flex flex-col gap-3">
                {details.homepage && <ExternalLink href={details.homepage}>Official site</ExternalLink>}
                <ExternalLink href={details.sourceUrl}>{target.type === "game" ? "View on RAWG" : "View on TMDB"}</ExternalLink>
              </section>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

/**
 * A YouTube trailer shows its thumbnail first and only loads the player
 * (privacy-enhanced youtube-nocookie.com) when you press play.
 * `compact`: for the small player under the search bar.
 */
export function TrailerPlayer({
  load,
  title,
  backdropUrl,
  compact = false,
}: {
  load: Load;
  title: string;
  backdropUrl: string | null;
  compact?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const details = load && "details" in load ? load.details : null;
  const trailer: Trailer | null = details?.trailer ?? null;

  return (
    <div className="relative aspect-video bg-[#0f1432] text-[#f4f5fa] overflow-hidden">
      {!load && <div className="absolute inset-0 grid place-items-center text-sm opacity-70">Loading trailer…</div>}

      {trailer?.kind === "youtube" &&
        (playing ? (
          <iframe
            className="absolute inset-0 size-full"
            src={`https://www.youtube-nocookie.com/embed/${trailer.youtubeKey}?autoplay=1&rel=0&modestbranding=1`}
            title={`${title}: ${trailer.name}`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0" aria-label={`Play trailer: ${trailer.name}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${trailer.youtubeKey}/hqdefault.jpg`} alt="" className="absolute inset-0 size-full object-cover" />
            <span aria-hidden className="absolute inset-0 bg-linear-to-t from-[#0f1432]/85 via-[#0f1432]/10 to-transparent" />
            <span className="absolute inset-0 grid place-items-center">
              <span className={`flex items-center gap-2 rounded-md bg-live font-bold transition-transform group-hover:scale-105 ${compact ? "px-4 py-3" : "px-5 py-3.5 text-lg sm:px-7 sm:py-5 sm:text-2xl"}`}>
                <svg viewBox="0 0 24 24" className={compact ? "size-6" : "size-7 sm:size-9"} aria-hidden>
                  <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
                </svg>
                Play trailer
              </span>
            </span>
            <span className={`absolute text-right font-bold drop-shadow ${compact ? "inset-x-3 bottom-2 text-sm truncate" : "right-5 bottom-4 left-5 sm:left-40 text-lg max-sm:hidden"}`}>{trailer.name}</span>
          </button>
        ))}

      {trailer?.kind === "file" && (
        <video className="absolute inset-0 size-full bg-black" src={trailer.url} poster={trailer.posterUrl ?? undefined} controls preload="none" title={trailer.name} />
      )}

      {details && !trailer && backdropUrl && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={backdropUrl} alt="" className="absolute inset-0 size-full object-cover" />
          <span aria-hidden className="absolute inset-0 bg-[#0f1432]/70" />
        </>
      )}
      {details && !trailer && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center">
          <div className="flex flex-col items-center gap-4">
            <p className={`headline ${compact ? "text-2xl" : "text-3xl sm:text-5xl"}`}>No trailer listed yet</p>
            <a
              href={details.trailerSearchUrl}
              target="_blank"
              rel="noreferrer"
              className="btn bg-live hover:bg-[#f4f5fa] hover:text-[#0f1432]"
            >
              Find trailers on YouTube
            </a>
          </div>
        </div>
      )}

      {trailer && details && !playing && !compact && (
        <a
          href={details.trailerSearchUrl}
          target="_blank"
          rel="noreferrer"
          className="btn absolute top-3 left-3 bg-[#0f1432]/80 hover:bg-live max-sm:hidden"
        >
          More trailers on YouTube
        </a>
      )}
    </div>
  );
}

export function WhereToWatch({ details, target }: { details: ItemDetails; target: DetailsTarget }) {
  if (details.type === "game") {
    return (
      <section>
        <h3 className="text-lg font-bold">Where to get it</h3>
        {details.stores.length ? (
          <ul className="mt-3 flex flex-col gap-1.5">
            {details.stores.map((s) => (
              <li key={s.name}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 rounded-md bg-raise px-3 py-2.5 font-bold transition-colors hover:bg-ink hover:text-paper"
                >
                  {s.name}
                  <ArrowOut />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-muted">No stores listed yet.</p>
        )}
      </section>
    );
  }

  const country = details.region ? regionName(details.region) : null;
  const w = details.watch;
  const groups: [string, WatchProvider[]][] = w
    ? ([
        ["With a subscription", w.stream],
        ["Free", w.free],
        ["Rent", w.rent],
        ["Buy", w.buy],
      ] as [string, WatchProvider[]][]).filter(([, list]) => list.length)
    : [];

  return (
    <section>
      <h3 className="text-lg font-bold">Where to watch</h3>
      {country && <p className="text-muted">In {country}</p>}
      {details.networks.length > 0 && (
        <p className="mt-3 font-bold">
          On TV: {details.networks.join(", ")}
        </p>
      )}
      {groups.length ? (
        <div className="mt-3 flex flex-col gap-3">
          {groups.map(([label, list]) => (
            <div key={label}>
              <p className="text-muted">{label}</p>
              <ul className="mt-1.5 flex flex-col gap-2">
                {list.map((p) => (
                  <li key={p.name} className="flex items-center gap-3">
                    {p.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.logoUrl} alt="" className="size-10 shrink-0 rounded-sm" />
                    ) : null}
                    <span className="font-semibold leading-tight">{p.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {w?.link && <ExternalLink href={w.link}>See all the choices</ExternalLink>}
        </div>
      ) : (
        <p className="mt-2 text-muted">
          {target.type === "movie" && target.precision === "day" && target.releaseDate
            ? `You can't watch it at home${country ? ` in ${country}` : ""} yet. ${target.releaseLabel?.startsWith("In theaters") ? "It opens in theaters first." : ""}`
            : `Nowhere to watch it${country ? ` in ${country}` : ""} yet.`}
        </p>
      )}
      {/* TMDB's watch-provider data comes from JustWatch, which must be credited. */}
      <p className="mt-3 text-sm text-faint">
        Streaming data from{" "}
        <a href="https://www.justwatch.com" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-accent">
          JustWatch
        </a>
      </p>
    </section>
  );
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center self-start gap-1.5 font-semibold underline decoration-accent decoration-2 underline-offset-4 hover:text-accent">
      {children}
      <ArrowOut />
    </a>
  );
}

function ArrowOut() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" aria-hidden>
      <path d="M6 3h7v7M13 3L4 12" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="square" />
    </svg>
  );
}

export function runtime(minutes: number, type: MediaType): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const text = h ? `${h}h${m ? ` ${m}m` : ""}` : `${m}m`;
  return type === "tv" ? `${text} episodes` : text;
}
