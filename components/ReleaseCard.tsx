"use client";

import { countdownParts, countdownTarget, formatRelease, parseISODate } from "@/lib/dates";
import type { ReleaseItem } from "@/lib/types";
import { Poster, TypeIcon } from "./bits";
import { HmsCountdown } from "./Countdown";
import { openDetails } from "./DetailsPanel";
import { Tilt } from "./Tilt";
import { useNow } from "./useNow";

export function DateMovedNote({ item, tone = "ink" }: { item: ReleaseItem; tone?: "ink" | "paper" }) {
  if (!item.dateChangedAt) return null;
  return (
    <p className={`inline-flex items-start gap-1.5 text-sm font-semibold leading-snug ${tone === "ink" ? "text-accent" : "text-on-live"}`}>
      <svg viewBox="0 0 16 16" className={`size-3.5 mt-0.5 shrink-0 ${tone === "ink" ? "text-accent" : "text-on-live"}`} aria-hidden>
        <path d="M2 8h10M8 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {item.previousReleaseDate ? `Date moved, was ${formatRelease(item.previousReleaseDate, item.previousPrecision ?? "tba")}` : "Date announced"}
    </p>
  );
}

const SHORT_MONTH = new Intl.DateTimeFormat("en-US", { month: "short" });

/**
 * The big line under a poster: the live day count, or the best we can say when
 * there's no exact date ("TBA", "Q3 2027", "Out now").
 */
function headlineFor(item: ReleaseItem, now: number): { big: string; small: string; live: boolean } {
  const target = countdownTarget(item);
  if (target) {
    const p = countdownParts(target, now);
    if (p.totalMs === 0) return { big: "Out", small: "now", live: false };
    return { big: String(p.days), small: p.days === 1 ? "day" : "days", live: true };
  }
  if (item.status === "released") return item.type === "tv" ? { big: "End", small: "finished", live: false } : { big: "Out", small: "now", live: false };
  const d = item.releaseDate ? parseISODate(item.releaseDate) : null;
  if (!d || item.precision === "tba") return { big: "TBA", small: "no date yet", live: false };
  switch (item.precision) {
    case "month":
      return { big: SHORT_MONTH.format(new Date(d.y, d.m - 1, 1)), small: String(d.y), live: false };
    case "quarter":
      return { big: `Q${Math.floor((d.m - 1) / 3) + 1}`, small: String(d.y), live: false };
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
        <li key={t} className={`rounded-sm px-2 py-1 text-xs font-bold leading-none ${chip}`}>
          {t}
        </li>
      ))}
      {tags.length > 3 && <li className="text-xs font-bold opacity-70">+{tags.length - 3}</li>}
    </ul>
  );
}

/** Poster buttons show on hover / focus, and always on touch screens. */
const TILE_CONTROL =
  "size-8 before:absolute before:-inset-1.5 grid place-items-center rounded-md bg-[#0f1432]/80 text-on-live cursor-pointer hover:bg-live opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-[opacity,background-color]";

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
    <article className="rise group relative flex min-w-0 flex-col" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
      {/* scroll-mt: lands just under the sticky year strip. */}
      <div id={period?.id} data-first={period ? "" : undefined} className="rail scroll-mt-24">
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
        {onPin && (
          <button
            type="button"
            onClick={onPin}
            className={`absolute top-2 left-2 ${TILE_CONTROL}`}
            aria-label={`Show ${item.title} in Next up`}
            title="Show in Next up"
          >
            <PinIcon className="size-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onRemove(item)}
          className={`absolute top-2 right-2 ${TILE_CONTROL}`}
          aria-label={`Remove ${item.title}`}
          title="Remove from watchlist"
        >
          <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </Tilt>
      {big && (
        <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
          <span className={`numerals leading-none ${big.live ? "text-[2.75rem] sm:text-[3.25rem]" : "text-3xl sm:text-4xl"} ${big.live && soon ? "text-accent" : ""}`}>
            {big.big}
          </span>
          <span className="text-sm font-bold">{big.small}</span>
          {target && !done && <HmsCountdown target={target} className="ml-auto text-[0.8125rem] text-faint max-sm:hidden" />}
        </p>
      )}
      {target && !done && <HmsCountdown target={target} className="mt-1 text-sm text-faint sm:hidden" />}
      <h3 className="mt-2 font-bold leading-snug line-clamp-2" title={item.title}>
        <button type="button" onClick={details} className="text-left cursor-pointer hover:text-accent">
          {item.title}
        </button>
      </h3>
      <p className="mt-0.5 flex items-start gap-1.5 text-sm leading-snug text-muted" title={item.releaseLabel}>
        <TypeIcon type={item.type} className="size-4 mt-px shrink-0 text-accent" />
        <span className="line-clamp-2">{item.releaseLabel}</span>
      </p>
      {item.precision === "day" && item.releaseDate && (
        <p className="mt-0.5 text-sm text-faint">{formatRelease(item.releaseDate, "day")}</p>
      )}
      {!target && item.precision !== "tba" && item.status !== "released" && (
        <p className="mt-0.5 text-sm text-faint">Exact date not announced</p>
      )}
      <DateMovedNote item={item} />
      <ItemTags item={item} />
    </article>
  );
}
