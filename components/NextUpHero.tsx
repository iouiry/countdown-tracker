"use client";

import { formatRelease, localMidnight } from "@/lib/dates";
import type { ReleaseItem } from "@/lib/types";
import { Poster, TypeMark } from "./bits";
import { HeroCountdown, SignalMeter } from "./Countdown";
import { DateMovedNote } from "./ReleaseCard";

/**
 * The soonest exact-dated release. The poster breaks out of the panel's top
 * edge; the T-minus readout is the loudest thing on the page.
 */
export function NextUpHero({ item }: { item: ReleaseItem }) {
  const target = item.releaseDate ? localMidnight(item.releaseDate) : null;
  if (!target) return null;
  return (
    <section aria-label="Next up" className="relative sm:mt-14">
      <div className="relative overflow-hidden rounded-2xl border border-pulse-line bg-midnight/70 backdrop-blur-xl">
        {item.posterUrl && (
          <div
            aria-hidden
            className="absolute -inset-10 bg-cover bg-center opacity-25 blur-3xl"
            style={{ backgroundImage: `url(${item.posterUrl})` }}
          />
        )}
        {/* Signal line along the top edge. */}
        <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-pulse to-transparent" />
        <div className="relative grid gap-6 p-5 sm:p-8 sm:pl-[15.5rem]">
          <div className="min-w-0">
            <p className="font-display text-xs text-pulse tracking-tight">Next up</p>
            <h2 className="font-display font-bold text-2xl sm:text-4xl leading-tight mt-2 text-balance [font-stretch:85%]">
              {item.title}
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
              <TypeMark type={item.type} />
              <span className="text-muted">{item.releaseLabel}</span>
              <span className="text-signal">{formatRelease(item.releaseDate, "day")}</span>
            </div>
            <DateMovedNote item={item} />
          </div>
          <div className="@container">
            <HeroCountdown target={target} />
          </div>
          <SignalMeter target={target} className="max-w-md" />
        </div>
      </div>
      {/* Poster overlaps the panel's top edge on wider screens. */}
      <div className="hidden sm:block absolute left-8 -top-12 rise" style={{ "--i": 0 } as React.CSSProperties}>
        <Poster
          src={item.posterUrl}
          title={item.title}
          className="w-44 h-66 rounded-xl border border-pulse-line shadow-[0_30px_60px_-20px_rgb(0_0_0/0.9),0_0_40px_-10px_rgb(0_209_178/0.5)]"
        />
      </div>
    </section>
  );
}
