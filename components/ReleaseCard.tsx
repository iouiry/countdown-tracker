"use client";

import { countdownParts, countdownTarget, formatRelease, parseISODate } from "@/lib/dates";
import type { ReleaseItem } from "@/lib/types";
import { plainLabel } from "@/lib/wording";
import { Poster, TypeIcon } from "./bits";
import { HmsCountdown } from "./Countdown";
import { openDetails } from "./DetailsPanel";
import { titleId } from "./list-events";
import { Tilt } from "./Tilt";
import { useNow } from "./useNow";

export function DateMovedNote({ item, tone = "ink" }: { item: ReleaseItem; tone?: "ink" | "paper" }) {
  if (!item.dateChangedAt) return null;
  return (
    <p className={`inline-flex items-start gap-1.5 mt-1 font-semibold leading-snug ${tone === "ink" ? "text-accent" : "text-on-live"}`}>
      <svg viewBox="0 0 16 16" className={`size-4 mt-1 shrink-0 ${tone === "ink" ? "text-accent" : "text-on-live"}`} aria-hidden>
        <path d="M2 8h10M8 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {item.previousReleaseDate ? `New date. It was ${formatRelease(item.previousReleaseDate, item.previousPrecision ?? "tba")}` : "New: the date is out"}
    </p>
  );
}

const SHORT_MONTH = new Intl.DateTimeFormat("en-US", { month: "short" });

/**
 * The big line under a poster: the live day count, or the best we can say when
 * there's no exact date ("No date yet", "Jul–Sep 2027", "Out now").
 */
function headlineFor(item: ReleaseItem, now: number): { big: string; small: string; live: boolean } {
  const target = countdownTarget(item);
  if (target) {
    const p = countdownParts(target, now);
    if (p.totalMs === 0) return { big: "Out", small: "now", live: false };
    if (p.days === 0) return { big: "Tomorrow", small: "", live: false };
    return { big: String(p.days), small: p.days === 1 ? "day" : "days", live: true };
  }
  if (item.status === "released") return item.type === "tv" ? { big: "Out", small: "all of it", live: false } : { big: "Out", small: "now", live: false };
  const d = item.releaseDate ? parseISODate(item.releaseDate) : null;
  if (!d || item.precision === "tba") return { big: "No date", small: "yet", live: false };
  switch (item.precision) {
    case "month":
      return { big: SHORT_MONTH.format(new Date(d.y, d.m - 1, 1)), small: String(d.y), live: false };
    case "quarter":
    {
      const first = Math.floor((d.m - 1) / 3) * 3;
      return { big: `${SHORT_MONTH.format(new Date(d.y, first, 1))}–${SHORT_MONTH.format(new Date(d.y, first + 2, 1))}`, small: String(d.y), live: false };
    }
    default:
      return { big: String(d.y), small: "year", live: false };
  }
}

/** Your tags under a tile (and in the Next Up block). */
export function ItemTags({ item, tone = "ink" }: { item: ReleaseItem; tone?: "ink" | "paper" }) {
  const tags = item.tags ?? [];
  if (!tags.length) return null;
  const chip = tone === "ink" ? "bg-raise" : "bg-[#0f1432]/55";
  return (
    <ul className="mt-1.5 flex flex-wrap items-center gap-1" aria-label="Your tags">
      {tags.slice(0, 3).map((t) => (
        <li key={t} className={`rounded-sm px-2 py-1.5 text-sm font-bold leading-none ${chip}`}>
          {t}
        </li>
      ))}
      {tags.length > 3 && <li className="text-sm font-bold opacity-70">+{tags.length - 3}</li>}
    </ul>
  );
}

/** Shortcuts on the poster for a mouse or keyboard. On touch screens they're in the details panel, where there's room for them. */
const TILE_CONTROL = "min-h-11 flex-1 cursor-pointer px-1 text-sm font-bold transition-colors hover:bg-live focus-visible:bg-live";

/** A push pin: "show this one in Next up". */
export function PinIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden>
      <path d="M5.5 1.5h5l-.8 4.2 2.3 2.8H4l2.3-2.8z" fill="currentColor" />
      <path d="M8 8.5v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** A tile on the wall: its rail (with the period's name on the first one), the whole poster, then the count. */
export function ReleaseCard({
  item,
  index = 0,
  soon = false,
  period,
  onRemove,
  onPin,
}: {
  item: ReleaseItem;
  index?: number;
  /** Out within a week: the count turns red. */
  soon?: boolean;
  /** Set on the first tile of a period: the heading its rail carries. */
  period?: { id: string; title: string; count: number };
  onRemove: (item: ReleaseItem) => void;
  /** Set when the item can lead the Next Up block (exact date still ahead). */
  onPin?: () => void;
}) {
  const now = useNow();
  const target = countdownTarget(item);
  const big = now === null ? null : headlineFor(item, now);
  const done = item.status === "released" || (now !== null && target !== null && target.getTime() <= now);
  const details = () => openDetails({ ...item, onWatchlist: true });
  return (
    <article id={titleId(item.key)} className="rise group scroll-mt-28 relative flex min-w-0 flex-col" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
      {/* scroll-mt: lands just under the sticky year strip. */}
      <div id={period?.id} data-first={period ? "" : undefined} className="rail scroll-mt-28">
        {period && (
          <h2 className="headline pt-3 text-xl sm:text-2xl whitespace-nowrap">
            {period.title}
            <span className="ml-2 font-medium text-faint">{period.count}</span>
          </h2>
        )}
      </div>
      <Tilt>
        <button type="button" onClick={details} className="block w-full cursor-pointer" aria-label={`${item.title}: details and trailer`}>
          <Poster src={item.posterUrl} title={item.title} className={`w-full aspect-[2/3] rounded-md ${done ? "opacity-60" : ""}`} />
        </button>
        <div className="absolute inset-x-0 bottom-0 z-10 flex divide-x divide-[#f4f5fa]/30 overflow-hidden rounded-b-md bg-[#0f1432]/90 text-on-live opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:hidden">
          {onPin && (
            <button type="button" onClick={onPin} className={TILE_CONTROL} aria-label={`Put ${item.title} at the top`}>
              Put at top
            </button>
          )}
          <button type="button" onClick={() => onRemove(item)} className={TILE_CONTROL} aria-label={`Remove ${item.title}`}>
            Remove
          </button>
        </div>
      </Tilt>
      {big && (
        <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
          <span className={`numerals leading-none ${big.live ? "text-[2.75rem] sm:text-[3.25rem]" : "text-3xl sm:text-4xl"} ${big.live && soon ? "text-accent" : ""}`}>
            {big.big}
          </span>
          <span className="text-lg font-bold">{big.small}</span>
        </p>
      )}
      {target && !done && <HmsCountdown target={target} className="mt-1.5 text-base text-muted" />}
      <h3 className="mt-3 text-lg font-bold leading-snug line-clamp-3" title={item.title}>
        <button type="button" onClick={details} className="text-left cursor-pointer hover:text-accent">
          {item.title}
        </button>
      </h3>
      <p className="mt-1 flex items-start gap-1.5 leading-snug text-muted">
        <TypeIcon type={item.type} className="size-4 mt-1 shrink-0 text-accent" />
        <span className="line-clamp-3">{plainLabel(item.releaseLabel, item.region)}</span>
      </p>
      {item.precision === "day" && item.releaseDate && (
        <p className="mt-1 text-muted">{formatRelease(item.releaseDate, "day")}</p>
      )}
      {!target && item.precision !== "tba" && item.status !== "released" && (
        <p className="mt-1 text-muted">The exact day isn&apos;t known yet</p>
      )}
      <DateMovedNote item={item} />
      <ItemTags item={item} />
    </article>
  );
}
