"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api-client";
import { REGIONS, regionName } from "@/lib/regions";
import type { ReleaseItem } from "@/lib/types";

/** Fired on window after the region changes; detail = the re-picked watchlist. */
export const REGION_EVENT = "region-change";
export type RegionChange = { region: string; items: ReleaseItem[] };

/**
 * "Dates for: Morocco". Picks the country movie release dates are shown for,
 * as quiet text in the header. A native select, so it is keyboard-
 * and screen-reader-friendly and type-to-jump works ("M" for Morocco).
 */
export function RegionPicker() {
  const [region, setRegion] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.status().then((s) => setRegion(s.region), () => setRegion(null));
  }, []);

  async function choose(next: string) {
    const prev = region;
    setRegion(next);
    setSaving(true);
    setError(null);
    try {
      const r = await api.setRegion(next);
      window.dispatchEvent(new CustomEvent<RegionChange>(REGION_EVENT, { detail: { region: r.region, items: r.items } }));
    } catch (e) {
      setRegion(prev);
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (region === null) return null;
  return (
    <div className="relative flex flex-col">
      <label className="flex items-center text-sm" title="Country used for movie release dates">
        <span className="text-faint max-sm:sr-only">Dates for</span>
        <span className="relative">
          <select
            value={region}
            onChange={(e) => choose(e.target.value)}
            disabled={saving}
            aria-busy={saving}
            className="field-sizing-content max-w-[14rem] appearance-none rounded-md bg-transparent pl-1.5 pr-7 py-2.5 font-bold cursor-pointer transition-colors hover:bg-raise focus-visible:outline-offset-0 disabled:cursor-wait disabled:opacity-70 [&>option]:bg-paper [&>option]:text-ink"
          >
            {/* Keep a code from .env.local selectable even if it's not in the list. */}
            {!REGIONS.some(([code]) => code === region) && <option value={region}>{regionName(region)}</option>}
            {REGIONS.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
          <svg viewBox="0 0 10 6" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-2.5 text-ink" aria-hidden>
            <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="square" />
          </svg>
        </span>
      </label>
      {error && (
        <p role="alert" className="absolute top-full right-0 whitespace-nowrap text-xs font-bold text-accent">
          Couldn&apos;t switch: {error}
        </p>
      )}
    </div>
  );
}
