"use client";

import { formatRelease, localMidnight } from "@/lib/dates";
import type { ReleaseItem } from "@/lib/types";
import { Poster, TypeMark } from "./bits";
import { FilmLeader, HeroClock, WaitCaption } from "./Countdown";
import { DateMovedNote } from "./ReleaseCard";

/**
 * The soonest exact-dated release on a solid red block (navy type, like the
 * "Crows Red" swatch): film-leader dial with the day count, then the title and
 * the rest of the clock. The poster is pinned over the block's top-right corner.
 */
export function NextUpHero({ item, onRemove }: { item: ReleaseItem; onRemove: (item: ReleaseItem) => void }) {
  const target = item.releaseDate ? localMidnight(item.releaseDate) : null;
  if (!target) return null;
  return (
    <section aria-label="Next up" className="relative mt-2 lg:mt-10">
      <div className="relative overflow-hidden bg-accent text-paper">
        <div className="relative grid gap-8 p-6 sm:p-10 md:grid-cols-[auto_1fr] items-center lg:pr-56">
          <div className="justify-self-center md:justify-self-start flex flex-col items-center gap-3">
            <FilmLeader target={target} startMs={Date.parse(item.addedAt)} />
            <WaitCaption target={target} startMs={Date.parse(item.addedAt)} />
          </div>
          <div className="min-w-0 flex flex-col gap-5">
            <div>
              <p className="kicker">Next up</p>
              <h2 className="headline text-5xl sm:text-7xl mt-3 text-balance">{item.title}</h2>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                <TypeMark type={item.type} tone="paper" />
                <span className="text-paper-muted">{item.releaseLabel}</span>
                <span className="font-bold">{formatRelease(item.releaseDate, "day")}</span>
              </div>
              <DateMovedNote item={item} tone="paper" />
            </div>
            <div className="@container">
              <HeroClock target={target} />
            </div>
          </div>
        </div>
        {/* The hero item isn't repeated in the list below, so it needs its own remove control. */}
        <button
          type="button"
          onClick={() => onRemove(item)}
          className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-paper-muted hover:bg-paper hover:text-ink"
          aria-label={`Remove ${item.title}`}
        >
          <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          Remove
        </button>
      </div>
      <div className="hidden lg:block absolute right-10 -top-8 rotate-3 rise" style={{ "--i": 0 } as React.CSSProperties}>
        <Poster
          src={item.posterUrl}
          title={item.title}
          className="w-40 h-60 rounded-sm ring-4 ring-ink shadow-[10px_10px_0_var(--paper)]"
        />
      </div>
    </section>
  );
}
