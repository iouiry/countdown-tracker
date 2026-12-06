"use client";

import { countdownTarget, formatRelease, parseISODate } from "@/lib/dates";
import type { ReleaseItem } from "@/lib/types";
import { Poster, TypeMark } from "./bits";
import { DaysLead, HmsCountdown, Lead } from "./Countdown";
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

/** Left column: the day count, or the best we can say when there's no exact date. */
function RowLead({ item }: { item: ReleaseItem }) {
  const target = countdownTarget(item);
  if (target) return <DaysLead target={target} />;
  if (item.status === "released") return <Lead big={item.type === "tv" ? "End" : "Out"} small={item.type === "tv" ? "finished" : "now"} />;
  const p = item.releaseDate ? parseISODate(item.releaseDate) : null;
  if (!p || item.precision === "tba") return <Lead big="TBA" small="no date yet" />;
  switch (item.precision) {
    case "month":
      return <Lead big={SHORT_MONTH.format(new Date(p.y, p.m - 1, 1))} small={String(p.y)} />;
    case "quarter":
      return <Lead big={`Q${Math.floor((p.m - 1) / 3) + 1}`} small={String(p.y)} />;
    default:
      return <Lead big={String(p.y)} small="year" />;
  }
}

export function ReleaseCard({
  item,
  index = 0,
  onRemove,
}: {
  item: ReleaseItem;
  index?: number;
  onRemove: (item: ReleaseItem) => void;
}) {
  const now = useNow();
  const target = countdownTarget(item);
  const done = item.status === "released" || (now !== null && target !== null && target.getTime() <= now);
  const approximate = !target && item.precision !== "tba" && item.status !== "released";
  return (
    <article
      className={`rise group relative grid grid-cols-[4.25rem_44px_1fr] sm:grid-cols-[6.5rem_56px_1fr_auto] items-center gap-x-4 sm:gap-x-6 border-t-2 border-ink py-4 pr-10 ${
        done ? "opacity-60" : ""
      }`}
      style={{ "--i": index } as React.CSSProperties}
    >
      <RowLead item={item} />
      <Poster
        src={item.posterUrl}
        title={item.title}
        className="w-11 h-[66px] sm:w-14 sm:h-[84px] rounded-[2px] transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105"
      />
      <div className="min-w-0 flex flex-col gap-1">
        <h3 className="font-bold text-[17px] sm:text-lg leading-snug truncate text-ink" title={item.title}>
          {item.title}
        </h3>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
          <TypeMark type={item.type} />
          <span className="text-sm text-muted truncate">{item.releaseLabel}</span>
        </div>
        {item.precision === "day" && item.releaseDate && (
          <p className="text-sm text-faint">{formatRelease(item.releaseDate, "day")}</p>
        )}
        {approximate && <p className="text-sm text-faint">Exact date not announced</p>}
        {target && !done && <HmsCountdown target={target} className="sm:hidden mt-1 text-xl" />}
        <DateMovedNote item={item} />
      </div>
      <div className="hidden sm:block text-right">{target && !done && <HmsCountdown target={target} />}</div>
      <button
        type="button"
        onClick={() => onRemove(item)}
        className="absolute top-3 right-0 size-8 grid place-items-center rounded-sm text-faint hover:text-paper hover:bg-accent"
        aria-label={`Remove ${item.title}`}
        title="Remove from watchlist"
      >
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
    </article>
  );
}
