"use client";

import { countdownParts, countdownTarget, formatRelease, parseISODate } from "@/lib/dates";
import type { ReleaseItem } from "@/lib/types";
import { Poster, TypeIcon } from "./bits";
import { HmsCountdown } from "./Countdown";
import { openDetails } from "./DetailsPanel";
import { useNow } from "./useNow";

export function DateMovedNote({ item, tone = "ink" }: { item: ReleaseItem; tone?: "ink" | "paper" }) {
  if (!item.dateChangedAt) return null;
  return (
    <p className={`inline-flex items-center gap-1.5 text-sm font-semibold ${tone === "ink" ? "text-accent" : "text-paper"}`}>
      <svg viewBox="0 0 16 16" className={`size-3.5 ${tone === "ink" ? "text-accent" : "text-paper"}`} aria-hidden>
        <path d="M2 8h10M8 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Date moved, was {formatRelease(item.previousReleaseDate ?? null, item.previousPrecision ?? "tba")}
    </p>
  );
}

const SHORT_MONTH = new Intl.DateTimeFormat("en-US", { month: "short" });

/**
 * The sticker on the poster: the live day count (red), or the best we can say
 * when there's no exact date (gold: "TBA", "Q3 2027", "Out now").
 */
function stickerFor(item: ReleaseItem, now: number): { big: string; small: string; live: boolean } {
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

function Sticker({ item }: { item: ReleaseItem }) {
  const now = useNow();
  if (now === null) return null;
  const s = stickerFor(item, now);
  return (
    <span
      className={`absolute -bottom-3 left-2 -rotate-2 flex items-baseline gap-1.5 px-2.5 pt-1.5 pb-1 ${
        s.live ? "bg-accent text-paper shadow-[3px_3px_0_var(--ink)]" : "bg-ink text-paper shadow-[3px_3px_0_var(--accent)]"
      }`}
    >
      <span className={`numerals leading-none ${s.big.length > 3 ? "text-3xl" : "text-4xl sm:text-5xl"}`}>{s.big}</span>
      <span className="text-xs font-bold uppercase tracking-wider">{s.small}</span>
    </span>
  );
}

/** Your tags under a tile, and a mark when there's a note (shown on hover). */
export function ItemTags({ item, tone = "ink" }: { item: ReleaseItem; tone?: "ink" | "paper" }) {
  const tags = item.tags ?? [];
  if (!tags.length && !item.note) return null;
  const chip = tone === "ink" ? "bg-ink text-paper" : "bg-paper text-ink";
  return (
    <ul className="mt-1 flex flex-wrap items-center gap-1" aria-label="Your tags">
      {tags.slice(0, 3).map((t) => (
        <li key={t} className={`px-1.5 py-0.5 text-xs font-bold leading-none ${chip}`}>
          {t}
        </li>
      ))}
      {tags.length > 3 && <li className="text-xs font-bold opacity-70">+{tags.length - 3}</li>}
      {item.note && (
        <li title={item.note} className="inline-flex items-center gap-1 text-xs font-semibold opacity-80">
          <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
            <path d="M3 2.5h10v8l-3 3H3z M10 13.5v-3h3" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinejoin="round" />
          </svg>
          <span className="sr-only">Note: {item.note}</span>
          Note
        </li>
      )}
    </ul>
  );
}

/** Poster buttons show on hover / focus, and always on touch screens. */
const TILE_CONTROL = "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity";

/** A push pin: "show this one in Next up". */
export function PinIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden>
      <path d="M5.5 1.5h5l-.8 4.2 2.3 2.8H4l2.3-2.8z" fill="currentColor" />
      <path d="M8 8.5v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** A watchlist tile: big poster with a day-count sticker, then the details and the ticking clock. */
export function ReleaseCard({
  item,
  index = 0,
  onRemove,
  onPin,
}: {
  item: ReleaseItem;
  index?: number;
  onRemove: (item: ReleaseItem) => void;
  /** Set when the item can lead the Next Up block (exact date still ahead). */
  onPin?: () => void;
}) {
  const now = useNow();
  const target = countdownTarget(item);
  const done = item.status === "released" || (now !== null && target !== null && target.getTime() <= now);
  const approximate = !target && item.precision !== "tba" && item.status !== "released";
  return (
    <article
      className={`rise group relative flex flex-col gap-3 ${done ? "opacity-60" : ""}`}
      style={{ "--i": Math.min(index, 15) } as React.CSSProperties}
    >
      <div className="relative">
        <button
          type="button"
          onClick={() => openDetails({ ...item, onWatchlist: true })}
          className="block w-full cursor-pointer"
          aria-label={`${item.title}: details and trailer`}
        >
          <Poster
            src={item.posterUrl}
            title={item.title}
            className="w-full aspect-[2/3] rounded-sm transition-transform duration-300 group-hover:-rotate-1 group-hover:-translate-y-1"
          />
        </button>
        <Sticker item={item} />
        {onPin && (
          <button
            type="button"
            onClick={onPin}
            className={`absolute top-2 left-2 size-8 grid place-items-center bg-paper/85 text-ink hover:bg-accent hover:text-paper ${TILE_CONTROL}`}
            aria-label={`Show ${item.title} in Next up`}
            title="Show in Next up"
          >
            <PinIcon className="size-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onRemove(item)}
          className={`absolute top-2 right-2 size-8 grid place-items-center bg-paper/85 text-ink hover:bg-accent hover:text-paper ${TILE_CONTROL}`}
          aria-label={`Remove ${item.title}`}
          title="Remove from watchlist"
        >
          <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <div className="min-w-0 mt-2 flex flex-col gap-1">
        <h3 className="font-bold leading-snug line-clamp-2 text-ink" title={item.title}>
          <button type="button" onClick={() => openDetails({ ...item, onWatchlist: true })} className="text-left hover:text-accent">
            {item.title}
          </button>
        </h3>
        <div className="flex items-start gap-2 min-w-0">
          <TypeIcon type={item.type} className="size-4 mt-0.5 shrink-0 text-accent" />
          <span className="text-sm leading-snug text-muted line-clamp-2" title={item.releaseLabel}>
            {item.releaseLabel}
          </span>
        </div>
        {item.precision === "day" && item.releaseDate && (
          <p className="text-sm text-faint">{formatRelease(item.releaseDate, "day")}</p>
        )}
        {approximate && <p className="text-sm text-faint">Exact date not announced</p>}
        {target && !done && <HmsCountdown target={target} className="mt-1 text-xl" />}
        <DateMovedNote item={item} />
        <ItemTags item={item} />
      </div>
    </article>
  );
}
