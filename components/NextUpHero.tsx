"use client";

import { formatRelease, localMidnight } from "@/lib/dates";
import type { ReleaseItem } from "@/lib/types";
import { Poster, TypeMark } from "./bits";
import { openDetails } from "./DetailsPanel";
import { HeroScene } from "./HeroScene";
import { FilmLeader, HeroClock, WaitCaption } from "./Countdown";
import { DateMovedNote, ItemTags, PinIcon } from "./ReleaseCard";

/**
 * The split's curve, rising from low on the left edge to the top-right corner:
 * a quadratic Bézier in the block's own 0..1 box. The red half sits above it,
 * the moving scene (HeroScene) below.
 */
const CUT = { start: [0, 0.9], control: [0.62, 0.7], end: [1, 0] } as const;

function cutPoints(steps = 24): [number, number][] {
  const { start: a, control: c, end: b } = CUT;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  });
}

const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
const SCENE_CLIP = `polygon(${[...cutPoints(), [1, 1], [0, 1]].map(([x, y]) => `${pct(x)} ${pct(y)}`).join(", ")})`;
const SEAM_PATH = `M${CUT.start.join(" ")} Q${CUT.control.join(" ")} ${CUT.end.join(" ")}`;

/**
 * The soonest exact-dated release on a block split along a rising curve: a red
 * gradient above, the title's artwork with a genre-matched particle effect
 * below, and a gold seam between. Film-leader dial with the day count, then
 * the title and the rest of the clock. The poster is pinned over the
 * block's top-right corner.
 */
export function NextUpHero({
  item,
  pinned,
  onRemove,
  onUnpin,
}: {
  item: ReleaseItem;
  /** Chosen by the user rather than the soonest release. */
  pinned: boolean;
  onRemove: (item: ReleaseItem) => void;
  onUnpin: () => void;
}) {
  const target = item.releaseDate ? localMidnight(item.releaseDate) : null;
  if (!target) return null;
  return (
    <section aria-label="Next up" className="relative mt-2 lg:mt-10">
      <div className="hero-block relative overflow-hidden text-paper">
        <div aria-hidden className="absolute inset-0" style={{ clipPath: SCENE_CLIP }}>
          <HeroScene backdropUrl={item.backdropUrl ?? item.posterUrl} mood={item.mood ?? "dust"} />
        </div>
        <svg aria-hidden viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full pointer-events-none">
          <path d={SEAM_PATH} fill="none" stroke="var(--trim)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="relative grid gap-8 p-6 sm:p-10 md:grid-cols-[auto_1fr] items-center lg:pr-56">
          <div className="justify-self-center md:justify-self-start flex flex-col items-center gap-3">
            <FilmLeader target={target} startMs={Date.parse(item.addedAt)} />
            <WaitCaption target={target} startMs={Date.parse(item.addedAt)} />
          </div>
          <div className="min-w-0 flex flex-col gap-5">
            <div>
              <p className="kicker">
                {pinned && <PinIcon className="size-3.5 -mr-1.5" />}
                {pinned ? "Pinned" : "Next up"}
              </p>
              <h2 className="headline text-5xl sm:text-7xl mt-3 text-balance">
                <button type="button" onClick={() => openDetails({ ...item, onWatchlist: true })} className="text-left uppercase hover:underline decoration-4 underline-offset-8">
                  {item.title}
                </button>
              </h2>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                <TypeMark type={item.type} tone="paper" />
                <span className="text-paper-muted">{item.releaseLabel}</span>
                <span className="font-bold">{formatRelease(item.releaseDate, "day")}</span>
              </div>
              <DateMovedNote item={item} tone="paper" />
              <ItemTags item={item} tone="paper" />
            </div>
            <div className="@container">
              <HeroClock target={target} />
            </div>
          </div>
        </div>
        {/* The hero item isn't repeated in the list below, so it needs its own controls. */}
        {/* Below lg the buttons sit in their own row so they never cover the countdown labels. */}
        <div className="relative flex flex-wrap items-center justify-end gap-1 px-3 pb-3 -mt-2 lg:absolute lg:bottom-4 lg:right-4 lg:p-0 lg:mt-0">
          <button
            type="button"
            onClick={() => openDetails({ ...item, onWatchlist: true })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-paper-muted hover:bg-paper hover:text-ink"
            aria-label={`${item.title}: details and trailer`}
          >
            <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
              <path d="M4.5 2.5v11l9-5.5z" fill="currentColor" />
            </svg>
            Trailer &amp; details
          </button>
          {pinned && (
            <button
              type="button"
              onClick={onUnpin}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-paper-muted hover:bg-paper hover:text-ink"
              aria-label={`Unpin ${item.title}`}
              title="Show the soonest release here again"
            >
              <PinIcon className="size-3.5" />
              Unpin
            </button>
          )}
          <button
            type="button"
            onClick={() => onRemove(item)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-paper-muted hover:bg-paper hover:text-ink"
            aria-label={`Remove ${item.title}`}
          >
            <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            Remove
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => openDetails({ ...item, onWatchlist: true })}
        aria-label={`${item.title}: details and trailer`}
        className="hidden lg:block absolute right-10 -top-8 rotate-3 rise cursor-pointer transition-transform hover:rotate-1 hover:-translate-y-1"
        style={{ "--i": 0 } as React.CSSProperties}
      >
        <Poster
          src={item.posterUrl}
          title={item.title}
          className="w-40 h-60 rounded-sm ring-4 ring-ink shadow-[10px_10px_0_var(--paper)]"
        />
      </button>
    </section>
  );
}
