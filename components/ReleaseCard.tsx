"use client";

import { countdownTarget, formatRelease } from "@/lib/dates";
import type { ReleaseItem } from "@/lib/types";
import { Poster, TypeMark } from "./bits";
import { CardCountdown, SignalMeter } from "./Countdown";
import { useNow } from "./useNow";

export function DateMovedNote({ item }: { item: ReleaseItem }) {
  if (!item.dateChangedAt) return null;
  return (
    <p className="inline-flex items-center gap-1.5 text-sm text-pulse">
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
        <path d="M2 8h10M8 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Date moved, was {formatRelease(item.previousReleaseDate ?? null, item.previousPrecision ?? "tba")}
    </p>
  );
}

function ReleaseValue({ item }: { item: ReleaseItem }) {
  const target = countdownTarget(item);
  if (target) {
    return (
      <div className="flex flex-col gap-2 sm:items-end">
        <CardCountdown target={target} />
        <SignalMeter target={target} className="w-full sm:w-44" />
      </div>
    );
  }
  if (item.status === "released") {
    return (
      <span className="font-display font-semibold text-xl">{item.type === "tv" ? "Finished" : "Out now"}</span>
    );
  }
  const approximate = item.precision !== "tba";
  return (
    <div className="flex flex-col sm:items-end">
      <span className="font-display font-semibold text-xl [font-stretch:85%]">
        {formatRelease(item.releaseDate, item.precision)}
      </span>
      <span className="text-xs text-faint mt-1">{approximate ? "Exact date not announced" : "Waiting on a date"}</span>
    </div>
  );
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
  return (
    <article
      className={`rise group relative grid grid-cols-[52px_1fr] sm:grid-cols-[60px_1fr_auto] items-center gap-x-4 gap-y-3 rounded-xl border border-line bg-panel p-3 pr-12 backdrop-blur-md transition-colors hover:border-pulse-line ${
        done ? "opacity-70" : ""
      }`}
      style={{ "--i": index } as React.CSSProperties}
    >
      <Poster
        src={item.posterUrl}
        title={item.title}
        className="w-[52px] h-[78px] sm:w-[60px] sm:h-[90px] rounded-md"
      />
      <div className="min-w-0 flex flex-col gap-1">
        <h3 className="font-semibold text-[17px] leading-snug truncate" title={item.title}>
          {item.title}
        </h3>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
          <TypeMark type={item.type} />
          <span className="text-sm text-muted truncate">{item.releaseLabel}</span>
        </div>
        {item.precision === "day" && item.releaseDate && (
          <p className="text-sm text-faint">{formatRelease(item.releaseDate, "day")}</p>
        )}
        <DateMovedNote item={item} />
      </div>
      <div className="col-span-2 sm:col-span-1">
        <ReleaseValue item={item} />
      </div>
      <button
        type="button"
        onClick={() => onRemove(item)}
        className="absolute top-2 right-2 size-8 grid place-items-center rounded-full text-faint hover:text-signal hover:bg-white/10"
        aria-label={`Remove ${item.title}`}
        title="Remove from watchlist"
      >
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </article>
  );
}
