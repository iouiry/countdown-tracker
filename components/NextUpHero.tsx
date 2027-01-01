"use client";

import { countdownParts, formatRelease, localMidnight, waitProgress } from "@/lib/dates";
import type { ReleaseItem } from "@/lib/types";
import { plainLabel } from "@/lib/wording";
import { Poster, TypeMark } from "./bits";
import { HeroClock } from "./Countdown";
import { openDetails } from "./DetailsPanel";
import { HeroScene } from "./HeroScene";
import { titleId } from "./list-events";
import { DateMovedNote, ItemTags, PinIcon } from "./ReleaseCard";
import { Tilt } from "./Tilt";
import { useNow } from "./useNow";

/**
 * The split between the red field and the artwork: a quadratic Bézier in the
 * block's own 0..1 box. On a wide screen it rises from the bottom-left corner
 * to the top edge; on a phone the red sits above the artwork.
 */
type Point = readonly [number, number];
type Cut = { start: Point; control: Point; end: Point };
const WIDE: Cut = { start: [0, 1], control: [0.64, 0.99], end: [0.72, 0] };
const PHONE: Cut = { start: [0, 0.8], control: [0.7, 0.82], end: [1, 0.55] };

const at = ({ start: a, control: c, end: b }: Cut, t: number): [number, number] => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
};

const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
const STEPS = Array.from({ length: 25 }, (_, i) => i / 24);

/** The artwork's outline: along the curve, then round the bottom-right. `shut` = all red, the curtain closed. */
function clip(cut: Cut, wide: boolean, shut = false) {
  const points = STEPS.map((t): [number, number] => {
    const [x, y] = at(cut, t);
    if (!shut) return [x, y];
    return wide ? [1 + x * 0.3, y] : [x, 1 + y * 0.1];
  });
  const corner: [number, number][] = [
    [1, wide ? 0 : 1],
    [1, 1],
    [0, 1],
  ];
  return `polygon(${[...points, ...corner].map(([x, y]) => `${pct(x)} ${pct(y)}`).join(", ")})`;
}

const CLIPS = {
  "--clip-lg": clip(WIDE, true),
  "--shut-lg": clip(WIDE, true, true),
  "--clip-sm": clip(PHONE, false),
  "--shut-sm": clip(PHONE, false, true),
} as React.CSSProperties;

/**
 * The seam is the wait: gold from the day you added the title up to today, faint
 * from today to release day (the far end). Static by rule: it only shows a value.
 */
function Seam({ cut, progress, className }: { cut: Cut; progress: number; className: string }) {
  const x = progress * cut.end[0];
  // The curve only ever moves right, so the point above x is found by halving.
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (at(cut, mid)[0] < x) lo = mid;
    else hi = mid;
  }
  const path = (from: number, to: number) =>
    "M" + STEPS.map((s) => at(cut, from + (to - from) * s).map((n) => n.toFixed(4)).join(" ")).join("L");
  const [dotX, dotY] = at(cut, lo);
  return (
    <div aria-hidden className={`hero-seam pointer-events-none absolute inset-0 ${className}`}>
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path d={path(lo, 1)} fill="none" stroke="#F4F5FA" strokeOpacity="0.45" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <path d={path(0, lo)} fill="none" stroke="var(--gold)" strokeWidth="6" vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        className="absolute size-4 -translate-1/2 rounded-full bg-gold ring-4 ring-[#0f1432]"
        style={{ left: pct(dotX), top: pct(dotY) }}
      />
    </div>
  );
}

/**
 * The pinned (or soonest) exact-dated release, across the full width: a red
 * field with the giant day count, the title's moving artwork beyond the curve,
 * and its poster.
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
  const now = useNow();
  const target = item.releaseDate ? localMidnight(item.releaseDate) : null;
  if (!target || now === null) return null;
  const p = countdownParts(target, now);
  const progress = waitProgress(Date.parse(item.addedAt), target, now);
  const details = () => openDetails({ ...item, onWatchlist: true });

  return (
    <section id={titleId(item.key)} aria-label="Next up" className="hero-block relative isolate overflow-hidden" style={CLIPS}>
      {/* key: a new title opens the curtain again. */}
      <div key={item.key} className="hero-scene absolute inset-0 -z-10 bg-[#0f1432]">
        <div className="absolute inset-0 max-lg:top-1/2 lg:left-[26%]">
          <HeroScene backdropUrl={item.backdropUrl ?? item.posterUrl} mood={item.mood ?? "dust"} />
        </div>
      </div>
      <Seam cut={WIDE} progress={progress} className="max-lg:hidden" />
      <Seam cut={PHONE} progress={progress} className="lg:hidden" />

      <div className="wrap relative flex min-h-[43rem] flex-col pt-6 pb-64 lg:min-h-[clamp(34rem,calc(100svh-16rem),46rem)] lg:justify-between lg:gap-8 lg:py-9">
        <p className="flex items-center gap-2 text-lg font-bold">
          {pinned && <PinIcon className="size-4 text-gold" />}
          {pinned ? "You put this at the top" : "Out next"}
        </p>

        <div
          className="mt-6 flex flex-wrap items-end gap-x-4 gap-y-3 sm:gap-x-6 lg:mt-0"
          role="timer"
          aria-label={`${p.days} days, ${p.hours} hours, ${p.minutes} minutes to go`}
        >
          <span className="day-count" data-digits={String(p.days).length} aria-hidden>
            {p.days}
          </span>
          <div aria-hidden className="flex flex-col gap-1.5">
            <span className="headline text-3xl sm:text-5xl">{p.days === 1 ? "day" : "days"}</span>
            <HeroClock target={target} tight={p.days > 99} />
          </div>
        </div>

        <div className="mt-7 max-w-[34rem] lg:mt-0">
          <h2 className="headline text-[2.5rem] sm:text-6xl text-balance break-words">
            <button type="button" onClick={details} className="text-left cursor-pointer hover:underline decoration-3 underline-offset-6">
              {item.title}
            </button>
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-lg font-bold">{formatRelease(item.releaseDate, "day")}</span>
            <TypeMark type={item.type} tone="paper" />
            <span>{plainLabel(item.releaseLabel, item.region)}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-full bg-gold" />
              {Math.floor(progress * 100)}% of the wait done
            </span>
            <DateMovedNote item={item} tone="paper" />
          </div>
          <ItemTags item={item} tone="paper" />
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button type="button" onClick={details} className="btn max-sm:px-3 bg-on-live text-[#0f1432] hover:bg-gold" aria-label={`Trailer and details: ${item.title}`}>
              <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
                <path d="M3.5 1.5v13l10.5-6.5z" fill="currentColor" />
              </svg>
              Trailer and details
            </button>
            {/* These two can reach past the curve, so they bring their own ground. */}
            {pinned && (
              <button type="button" onClick={onUnpin} className="btn max-sm:px-3 bg-[#0f1432]/55 hover:bg-[#0f1432]" title="Show whatever comes out next here instead">
                Don&apos;t keep at top
              </button>
            )}
            <button type="button" onClick={() => onRemove(item)} className="btn max-sm:px-3 bg-[#0f1432]/55 hover:bg-[#0f1432]" aria-label={`Remove ${item.title}`}>
              Remove
            </button>
          </div>
        </div>

        <div className="absolute right-[clamp(1rem,4vw,3.5rem)] bottom-6 w-28 sm:w-36 lg:bottom-9 lg:w-56">
          <Tilt>
            <button type="button" onClick={details} aria-label={`${item.title}: poster, opens details`} className="block w-full cursor-pointer">
              <Poster src={item.posterUrl} title={item.title} className="w-full aspect-[2/3] rounded-md shadow-[0_18px_50px_rgb(15_20_50/0.55)]" />
            </button>
          </Tilt>
        </div>
      </div>
    </section>
  );
}
