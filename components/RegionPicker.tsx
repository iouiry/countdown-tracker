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
 * in the gold bar style of the main nav. A native select, so it is keyboard-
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
    <div className="flex flex-col items-end gap-1">
      <label className="flex items-center gap-2 bg-ink p-1 pl-3" title="Country used for movie release dates">
        <span className="text-[0.65rem] sm:text-xs font-extrabold uppercase tracking-widest text-paper-muted">Dates for</span>
        <span className="relative">
          <select
            value={region}
            onChange={(e) => choose(e.target.value)}
            disabled={saving}
            aria-busy={saving}
            className="field-sizing-content max-w-[14rem] appearance-none bg-accent text-paper pl-2.5 pr-7 py-1.5 text-xs sm:text-sm font-extrabold uppercase tracking-wider cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-80 [&>option]:bg-paper [&>option]:text-ink [&>option]:normal-case"
          >
            {/* Keep a code from .env.local selectable even if it's not in the list. */}
            {!REGIONS.some(([code]) => code === region) && <option value={region}>{regionName(region)}</option>}
            {REGIONS.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
          <svg viewBox="0 0 10 6" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-2.5 text-paper" aria-hidden>
            <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="square" />
          </svg>
        </span>
      </label>
      {error && (
        <p role="alert" className="text-xs font-bold text-accent">
          Couldn&apos;t switch: {error}
        </p>
      )}
    </div>
  );
}
