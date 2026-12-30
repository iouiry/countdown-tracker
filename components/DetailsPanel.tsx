"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { countdownParts, countdownTarget, formatRelease } from "@/lib/dates";
import { regionName } from "@/lib/regions";
import type { DatePrecision, ItemDetails, MediaType, Trailer, WatchProvider } from "@/lib/types";
import { Poster, TYPE_NAMES, TypeIcon } from "./bits";
import { HmsCountdown } from "./Countdown";
import { TagsEditor } from "./TagsEditor";
import { useNow } from "./useNow";
import { tagsInUse } from "@/lib/tags";

/** What the panel can show straight away, before the details load. */
export interface DetailsTarget {
  key: string;
  type: MediaType;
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [target, setTarget] = useState<DetailsTarget | null>(null);
  const [load, setLoad] = useState<Load>(null);
  const [knownTags, setKnownTags] = useState<string[]>([]);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const t = (e as CustomEvent<DetailsTarget>).detail;
      setTarget(t);
      dialogRef.current?.showModal();
      if (t.onWatchlist) api.watchlist().then((items) => setKnownTags(tagsInUse(items)), () => undefined);
      api.details(t.key).then(
        (details) => setLoad({ key: t.key, details }),
        (err) => setLoad({ key: t.key, error: errorMessage(err) }),
      );
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  // No page scrolling behind the panel.
  useEffect(() => {
    document.documentElement.style.overflow = target ? "hidden" : "";
  }, [target]);

  const current = load && target && load.key === target.key ? load : null;

  return (
    <dialog
      ref={dialogRef}
      aria-label={target?.title ?? "Details"}
      onClose={() => setTarget(null)}
      onClick={(e) => e.target === dialogRef.current && dialogRef.current.close()}
      className="details-panel m-auto w-[min(64rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain bg-paper text-ink border-2 border-ink p-0 backdrop:bg-[#0f1432]/80 backdrop:backdrop-blur-sm"
    >
      {target && (
        // key: a fresh panel (and a stopped video) for every title.
        <Panel key={target.key} target={target} load={current} knownTags={knownTags} onClose={() => dialogRef.current?.close()} />
      )}
    </dialog>
  );
}

function Panel({
  target,
  load,
  knownTags,
  onClose,
}: {
  target: DetailsTarget;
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
      <button
        type="button"
        onClick={onClose}
        className="absolute top-3 right-3 z-10 size-10 grid place-items-center bg-ink text-paper hover:bg-accent"
        aria-label="Close"
      >
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>

      <TrailerPlayer load={load} title={target.title} backdropUrl={target.backdropUrl ?? null} />

      <div className="p-5 sm:p-8 flex flex-col gap-8">
        <header className="flex gap-5 items-start">
          <Poster src={target.posterUrl} title={target.title} className="hidden sm:block w-28 aspect-[2/3] shrink-0 rounded-sm -mt-20 ring-4 ring-paper relative" />
          <div className="min-w-0 flex flex-col gap-2">
            <h2 className="headline text-4xl sm:text-6xl text-balance">{target.title}</h2>
            {details?.tagline && <p className="text-lg text-muted">{details.tagline}</p>}
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <TypeIcon type={target.type} className="size-4 text-accent" />
              {facts.map((f) => (
                <span key={f}>{f}</span>
              ))}
            </p>
            <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="font-bold">{formatRelease(target.releaseDate, target.precision)}</span>
              {target.releaseLabel && <span className="text-sm text-faint">{target.releaseLabel}</span>}
              {ahead && (
                <span className="inline-flex items-baseline gap-2 text-accent">
                  <span className="numerals text-2xl leading-none">
                    {countdownParts(countdown, now).days}
                    <span className="text-sm font-medium ml-0.5">d</span>
                  </span>
                  <HmsCountdown target={countdown} className="text-2xl" />
                </span>
              )}
            </p>
          </div>
        </header>

        {/* One fixed spot, so it never remounts (and loses a half-typed tag) when the details arrive. */}
        {target.onWatchlist && (
          <div className="max-w-2xl">
            <TagsEditor itemKey={target.key} initialTags={target.tags ?? []} knownTags={knownTags} />
          </div>
        )}

        {load && "error" in load && (
          <p className="border-2 border-accent p-4 font-bold text-accent">Couldn&apos;t load the details: {load.error}</p>
        )}
        {!load && <p className="text-faint">Loading details…</p>}

        {details && (
          <div className="grid gap-8 md:grid-cols-[1fr_18rem]">
            <div className="flex flex-col gap-6 min-w-0">
              {details.overview && (
                <section>
                  <h3 className="kicker text-accent">Story</h3>
                  <p className="mt-2 leading-relaxed max-w-[65ch] whitespace-pre-line line-clamp-[12]">{details.overview}</p>
                </section>
              )}
              {details.credits.length > 0 && (
                <dl className="flex flex-wrap gap-x-8 gap-y-3">
                  {details.credits.map((c) => (
                    <div key={c.label}>
                      <dt className="text-xs font-bold uppercase tracking-widest text-faint">{c.label}</dt>
                      <dd className="font-semibold">{c.names.join(", ")}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {details.cast.length > 0 && (
                <section>
                  <h3 className="kicker text-accent">Cast</h3>
                  <ul className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-4">
                    {details.cast.map((c) => (
                      <li key={c.name} className="flex items-center gap-3 min-w-0">
                        <Poster src={c.photoUrl} title={c.name} className="size-12 shrink-0 rounded-full" />
                        <span className="min-w-0">
                          <span className="block text-sm font-bold leading-tight truncate">{c.name}</span>
                          {c.character && <span className="block text-xs text-faint leading-tight truncate">{c.character}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <aside className="flex flex-col gap-6">
              <WhereToWatch details={details} target={target} />
              <section className="flex flex-col gap-1.5 text-sm">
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
              <span className={`grid place-items-center bg-accent transition-transform group-hover:scale-105 ${compact ? "size-14 shadow-[4px_4px_0_var(--trim)]" : "size-20 sm:size-24 shadow-[6px_6px_0_var(--trim)]"}`}>
                <svg viewBox="0 0 24 24" className={`ml-1 ${compact ? "size-6" : "size-9 sm:size-10"}`} aria-hidden>
                  <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
                </svg>
              </span>
            </span>
            <span className={`absolute text-right font-bold drop-shadow ${compact ? "inset-x-3 bottom-2 text-sm truncate" : "right-5 bottom-4 left-5 sm:left-40 text-lg"}`}>{trailer.name}</span>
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
              className="inline-flex items-center gap-2 bg-accent px-4 py-2 font-extrabold uppercase tracking-wider text-sm hover:bg-[#f4f5fa] hover:text-[#0f1432]"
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
          className="absolute top-3 left-3 bg-[#0f1432]/80 px-3 py-1.5 text-xs font-bold uppercase tracking-wider hover:bg-accent"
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
        <h3 className="kicker text-accent">Where to get it</h3>
        {details.stores.length ? (
          <ul className="mt-3 flex flex-col gap-1.5">
            {details.stores.map((s) => (
              <li key={s.name}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 border-2 border-ink px-3 py-2 font-bold hover:bg-ink hover:text-paper"
                >
                  {s.name}
                  <ArrowOut />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">No stores listed yet.</p>
        )}
      </section>
    );
  }

  const country = details.region ? regionName(details.region) : null;
  const w = details.watch;
  const groups: [string, WatchProvider[]][] = w
    ? ([
        ["Stream", w.stream],
        ["Free", w.free],
        ["Rent", w.rent],
        ["Buy", w.buy],
      ] as [string, WatchProvider[]][]).filter(([, list]) => list.length)
    : [];

  return (
    <section>
      <h3 className="kicker text-accent">Where to watch</h3>
      {country && <p className="mt-1 text-xs text-faint">In {country}</p>}
      {details.networks.length > 0 && (
        <p className="mt-3 font-bold">
          Airs on {details.networks.join(", ")}
        </p>
      )}
      {groups.length ? (
        <div className="mt-3 flex flex-col gap-3">
          {groups.map(([label, list]) => (
            <div key={label}>
              <p className="text-xs font-bold uppercase tracking-widest text-faint">{label}</p>
              <ul className="mt-1.5 flex flex-wrap gap-2">
                {list.map((p) => (
                  <li key={p.name} title={p.name}>
                    {p.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.logoUrl} alt={p.name} className="size-10 rounded-sm" />
                    ) : (
                      <span className="inline-block border-2 border-ink px-2 py-1 text-xs font-bold">{p.name}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {w?.link && <ExternalLink href={w.link}>All options on TMDB</ExternalLink>}
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">
          {target.type === "movie" && target.precision === "day" && target.releaseDate
            ? `Not on streaming${country ? ` in ${country}` : ""} yet. ${target.releaseLabel?.startsWith("In theaters") ? "It opens in theaters first." : ""}`
            : `No streaming options listed${country ? ` in ${country}` : ""} yet.`}
        </p>
      )}
      {/* TMDB's watch-provider data comes from JustWatch, which must be credited. */}
      <p className="mt-3 text-xs text-faint">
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
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold underline decoration-accent decoration-2 underline-offset-4 hover:text-accent">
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
